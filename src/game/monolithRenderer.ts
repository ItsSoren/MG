import { createPrismColumn } from './prismColumn';
import { PRISM_HOVER_HEIGHT, PRISM_SPAWN_HEIGHT, getAegisLengthScale } from './catalog';
import { createTrailGroundMaterial, createTrailCurtainMaterial } from './trailMaterials';
import { FocusVisuals } from './focusVisuals';
import { SolarBeamVisuals } from './solarBeamVisuals';
import { KaleideodVisuals } from './kaleideodVisuals';
import { Barrier3DVisuals } from './barrier3dVisuals';
import * as THREE from 'three';
import {
  type ArenaMonolithObstacle,
  type ColumnObstacle,
  getArenaMonolithsAround,
  getColossalHoleSeedOffset,
  getColumnsAround,
  isOnColossalTerrain,
} from './arenaTopology';
import type { MonolithEngine } from './monolithEngine';
import {
  getEnchantmentColorDef,
  getEnergyColorDef,
  getTesseractColorDef,
  getTesseractMaterialDef,
} from './progression';
import { getMapStyleDef } from './mapStyles';
import {
  INTRO_AMBIENT_4D_FORMS,
  INTRO_SLASH_EVENTS,
  INTRO_SPATIAL_RIFTS,
  ORTHOPLEX_EDGES,
  ORTHOPLEX_VERTS_4D,
  clamp01,
  lerp,
  smoothstep,
} from './introCinematic';
import { isBossKind } from './catalog';
import {
  GRAPHICS_QUALITY_CONFIGS,
  detectDefaultGraphicsQuality,
  evaluateGpuBenchmark,
  hasSavedGraphicsQuality,
  loadCachedGpuBenchmark,
  saveCachedGpuBenchmark,
  type DynamicCameraMode,
  type GraphicsQualityConfig,
  type GraphicsQualityPreset,
} from './graphicsQuality';
import { bakeFogNoiseTexture, bakeOpticalFlareTexture } from './prewarmTextures';
import type {
  ActiveZone,
  BossKind,
  ChimeraCrownKind,
  ClayBiome,
  EnchantmentColorId,
  EnergyColorId,
  MapStyleId,
  PlayerFormTier,
  ProjectedPlayerLabel,
  ShardShape,
  SpawnArenaId,
  StandardEnemyKind,
  TesseractColorId,
  TesseractMaterialId,
} from './types';

const MAX_COOP_ALLIES = 8;
const MAX_COOP_TETHER_PARTICLES = 420;
const _tetherColA = new THREE.Color();
const _tetherColB = new THREE.Color();
const _tetherColHot = new THREE.Color(0x38bdf8);
const _tetherPtA = new THREE.Vector3();
const _tetherPtB = new THREE.Vector3();

const MAX_ABYSS_LIGHTS = 16;
const abyssLightUniforms = {
  uAbyssMode: { value: 0 },
  uAbyssLightCount: { value: 0 },
  uAbyssLights: {
    value: Array.from({ length: MAX_ABYSS_LIGHTS }, () => new THREE.Vector4(0, 0, 1, 0)),
  },
  uAbyssLightColors: {
    value: Array.from({ length: MAX_ABYSS_LIGHTS }, () => new THREE.Vector3(1, 1, 1)),
  },
};
const _abyssColTmp = new THREE.Color();

interface BossRigInstance {
  kind: BossKind;
  group: THREE.Group;
  primary: THREE.Group;
  ringA?: THREE.Group;
  ringB?: THREE.Group;
  ringC?: THREE.Group;
  orbiters: THREE.Group[];
  sigil: THREE.Mesh;
  outerSigil?: THREE.Mesh;
  auraBeam?: THREE.Mesh;
  auraMat?: THREE.MeshBasicMaterial;
  sigilMat?: THREE.MeshBasicMaterial;
  accentLight?: THREE.PointLight;
  accentHex: number;
  shadowSize: number;
  baseY: number;
  assignedId: number;
}

const CHIMERA_CROWN_KINDS: ChimeraCrownKind[] = ['torus', 'halo', 'crown', 'blades'];
const MAX_CHIMERA_CROWNS = 96;

// Pre-allocated Zero-GC math helpers
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _quatSpin = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const _energyPrimaryTmp = new THREE.Color();
const _energySecondaryTmp = new THREE.Color();
const _energyGlowTmp = new THREE.Color();
const _energyTintTmp = new THREE.Color();
const _energyNeutralLight = new THREE.Color(0xbfdbfe);
const _up = new THREE.Vector3(0, 1, 0);
const _forward = new THREE.Vector3(0, 0, 1);
const _dir = new THREE.Vector3();
const _introBgCol = new THREE.Color();
const _introCrimsonCol = new THREE.Color(0x4c1624);
const _introTargetCol = new THREE.Color();
const _introWhiteCol = new THREE.Color(0xffffff);
const _introRiftCrimson = new THREE.Color(0xf43f5e);
const _introRiftCyan = new THREE.Color(0x67e8f9);
const _introCamRight = new THREE.Vector3();
const _introCamUp = new THREE.Vector3();
const _introCamFwd = new THREE.Vector3();
const _introLookVec = new THREE.Vector3();
const _introFormOrigins = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

// 16 vertices of a 4D Tesseract (+/-1, +/-1, +/-1, +/-1) & 32 edges
const TESSERACT_VERTS_4D: readonly [number, number, number, number][] = Array.from(
  { length: 16 },
  (_, i) => [
    i & 1 ? 1 : -1,
    i & 2 ? 1 : -1,
    i & 4 ? 1 : -1,
    i & 8 ? 1 : -1,
  ]
);

const TESSERACT_EDGES: readonly [number, number][] = (() => {
  const edges: [number, number][] = [];
  for (let a = 0; a < 16; a++) {
    for (let bit = 0; bit < 4; bit++) {
      const b = a ^ (1 << bit);
      if (a < b) edges.push([a, b]);
    }
  }
  return edges;
})();

// High-contrast monochrome cartoon palette for classic 3D enemies
const TOON_SLATE = new THREE.Color(0x5b616e);
const TOON_CONCRETE = new THREE.Color(0xe6e8ee);
const TOON_GRAPHITE = new THREE.Color(0x2f323b);
const TOON_ELITE = new THREE.Color(0x14151b);
const TOON_FLASH = new THREE.Color(0xcbd0d8);
// Distinct dark amethyst identity for Torus Weaver (Donut) so it never blends with grey slates/concrete
const TOON_TORUS_AMETHYST = new THREE.Color(0x6d28d9);

// Prismatic shard and dust puff tints
const SHARD_DARK = new THREE.Color(0x3a3c42);
const SHARD_MID = new THREE.Color(0x9a9ca3);
const SHARD_LIGHT = new THREE.Color(0xf2f2f0);
const SHARD_DUST = new THREE.Color(0xdadce2);
const SHARD_GLITCH_DARK = new THREE.Color(0x050507);
const SHARD_GLITCH_LIGHT = new THREE.Color(0xfafafa);
const SHARD_EMBER = new THREE.Color(0xffa928);
const SHARD_GOLD = new THREE.Color(0xffd700);
const SHARD_CRIMSON = new THREE.Color(0xff1e38);

// Pure jet-black unlit faceless liquid drops + colored mini-tesseract powerup tints
const LIQUID_BLACK = new THREE.Color(0x070709);
const RELIC_WHITE = new THREE.Color(0xf8fafc);
const RELIC_WHITE_CORE = new THREE.Color(0x0e0e10);
const RELIC_RED = new THREE.Color(0xef4444);
const RELIC_RED_CORE = new THREE.Color(0xfecaca);
const RELIC_GREEN = new THREE.Color(0x22c55e);
const RELIC_GREEN_CORE = new THREE.Color(0xdcfce7);
const RELIC_YELLOW = new THREE.Color(0xfacc15);
const RELIC_YELLOW_CORE = new THREE.Color(0xfef9c3);
const RELIC_CYAN = new THREE.Color(0x06b6d4);
const RELIC_CYAN_CORE = new THREE.Color(0xcffafe);
const RELIC_VIOLET = new THREE.Color(0xa855f7);
const RELIC_VIOLET_CORE = new THREE.Color(0xf3e8ff);
const RELIC_SINGULARITY = new THREE.Color(0x111114);
const RELIC_SINGULARITY_CORE = new THREE.Color(0xec4899);
const RELIC_AEGIS = new THREE.Color(0x2563eb);
const RELIC_AEGIS_CORE = new THREE.Color(0xffffff);
const RELIC_COLOSSUS = new THREE.Color(0xf97316);
const RELIC_COLOSSUS_CORE = new THREE.Color(0xffedd5);

const MAX_ENEMY_PER_TYPE = 140;
const MAX_LANCES = 72;
const MAX_LANCE_TRAILS = 324;
const MAX_CUBES = 180;
const MAX_SCYTHES = 48;
const MAX_SCYTHE_GHOSTS = MAX_SCYTHES * 5;
const MAX_WHIPS = 24;
const MAX_PENDULUM_BREACHES = 20;
const MAX_TRAIL_TILES = 48;
const MAX_DISCS = 24;
const MAX_STAR_BOOMERANGS = 36;
const MAX_TESSERACT_MINES = 36;
const MAX_MORTARS = 24;
const MAX_ENEMY_ORBS = 160;
const MAX_ENEMY_LOBS = 64;
const MAX_ENEMY_ARROWS = 96;
const MAX_ENEMY_PROJ_TRAILS = 384;
const MAX_CHARGE_MOTES = 256;
const MAX_AURA_RINGS = 32;
const MAX_CRYSTALS = 1200;
const MAX_RELICS = 28;
const MAX_SHARDS_PER_SHAPE = 140;
const MAX_SHADOWS = 380;
const MAX_BEAMS = 180;
const MAX_ARCS = 110;
const MAX_FLARES = 320;
const MAX_RINGS = 56;
const MAX_PYLONS = 16;
const MAX_VORTEX = 16;
const MAX_ORBITS = 8;
const MAX_FAMILIARS = 8;
const MAX_FAMILIAR_BOLTS = 72;
const MAX_PROPS = 84;
const MAX_PENDULUMS = 8;
const MAX_PENDULUM_CHAIN_LINKS = MAX_PENDULUMS * 300;
const MAX_RESONANCE = 32;
const MAX_GUILLOTINES = 16;
const MAX_MINKOWSKI = 16;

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
  'cube_fort',
  'tetra_archer',
  'tetra_laser',
  'torus_disc',
  'torus_sentinel',
  'torus_healer',
  'octa_prism',
  'octa_summoner',
  'octa_shielder',
  'pylon_spark',
  'pylon_warden',
  'pylon_tesla',
  'pylon_amplifier',
  'chrono_warden',
  'chrono_sniper',
  'chrono_lancer',
  'chrono_phantom',
  'chrono_dialist',
  'chrono_echo',
];

const SHARD_SHAPES: readonly ShardShape[] = ['cube', 'wedge', 'slab', 'prism'];

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const u = Math.max(0, Math.min(1, t));
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
}

let cachedSoftwareWebGL: boolean | null = null;

function getWebGLRendererString(
  gl: WebGLRenderingContext | WebGL2RenderingContext | null
): string {
  if (!gl) return 'none';
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    return String(gl.getParameter(param) ?? 'unknown');
  } catch {
    return 'unknown';
  }
}

function isSoftwareWebGLContext(
  gl: WebGLRenderingContext | WebGL2RenderingContext | null
): boolean {
  if (!gl) return true;
  const gpu = getWebGLRendererString(gl);
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export function detectSoftwareWebGL(): boolean {
  if (cachedSoftwareWebGL !== null) return cachedSoftwareWebGL;
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      stencil: false,
      failIfMajorPerformanceCaveat: false,
    }) as WebGL2RenderingContext | null;
    cachedSoftwareWebGL = isSoftwareWebGLContext(gl);
    return cachedSoftwareWebGL;
  } catch {
    cachedSoftwareWebGL = true;
    return true;
  }
}

function createResilientWebGLRenderer(
  wantAntialias: boolean,
  safeMode: boolean
): {
  renderer: THREE.WebGLRenderer;
  isSoftwareGl: boolean;
  hasStencil: boolean;
  gpuRendererString: string;
} {
  // Three.js r163+ (0.187) strictly requires WebGL2 (#version 300 es).
  // Avoid 'high-performance' GPU switching which frequently triggers webglcontextlost
  // on dual-GPU laptops and sandboxed iframes; let Three.js attach its context
  // listeners BEFORE getContext('webgl2').
  const attempts: Array<{
    antialias: boolean;
    powerPreference: WebGLPowerPreference;
    stencil: boolean;
  }> = safeMode
    ? [
        {
          antialias: false,
          powerPreference: 'default',
          stencil: false,
        },
        {
          antialias: false,
          powerPreference: 'low-power',
          stencil: false,
        },
      ]
    : [
        {
          antialias: wantAntialias,
          powerPreference: 'high-performance',
          stencil: true,
        },
        {
          antialias: wantAntialias,
          powerPreference: 'default',
          stencil: true,
        },
        {
          antialias: false,
          powerPreference: 'default',
          stencil: false,
        },
        {
          antialias: false,
          powerPreference: 'low-power',
          stencil: false,
        },
      ];

  let lastError: unknown = null;
  let lastCreationStatus = '';
  for (const attempt of attempts) {
    const canvas = document.createElement('canvas');
    let creationStatus = '';
    const onCreationError = (e: Event) => {
      const msg = (e as WebGLContextEvent).statusMessage;
      if (msg) creationStatus = msg;
    };
    canvas.addEventListener('webglcontextcreationerror', onCreationError, false);

    // Acquire WebGL2 context before calling new THREE.WebGLRenderer() so that
    // if Chrome has blocked WebGL for this origin, we fail cleanly without
    // triggering Three.js internal console.error spam.
    let gl: WebGL2RenderingContext | null = null;
    try {
      gl = canvas.getContext('webgl2', {
        antialias: attempt.antialias,
        powerPreference: attempt.powerPreference,
        alpha: false,
        stencil: attempt.stencil,
        depth: true,
        failIfMajorPerformanceCaveat: false,
      }) as WebGL2RenderingContext | null;
    } catch (err) {
      lastError = err;
    }
    canvas.removeEventListener('webglcontextcreationerror', onCreationError, false);

    if (creationStatus) lastCreationStatus = creationStatus;
    if (!gl || gl.isContextLost()) {
      // If Chrome explicitly blocked this origin from creating WebGL contexts,
      // stop immediately instead of retrying additional context allocations.
      if (/blocked|context loss/i.test(creationStatus)) {
        break;
      }
      continue;
    }

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        context: gl,
        antialias: attempt.antialias,
        powerPreference: attempt.powerPreference,
        alpha: false,
        stencil: attempt.stencil,
        depth: true,
        failIfMajorPerformanceCaveat: false,
      });
      const gpuRendererString = getWebGLRendererString(gl);
      const isSoftwareGl = isSoftwareWebGLContext(gl);
      cachedSoftwareWebGL = isSoftwareGl;
      return {
        renderer,
        isSoftwareGl,
        hasStencil: attempt.stencil,
        gpuRendererString,
      };
    } catch (err) {
      if (renderer) {
        try {
          renderer.dispose();
        } catch {
          // Ignore disposal error on failed init.
        }
      }
      lastError = err;
    }
  }

  const detail =
    lastCreationStatus ||
    (lastError instanceof Error ? lastError.message : '') ||
    'WebGL2 context could not be created.';
  throw new Error(detail);
}

function toFlatGeometry(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const flat = source.index ? source.toNonIndexed() : source.clone();
  flat.computeVertexNormals();
  return flat;
}

function mergeFlatGeometries(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flatParts = parts.map((p) => {
    const f = p.index ? p.toNonIndexed() : p.clone();
    p.dispose();
    return f;
  });
  let totalVerts = 0;
  for (let i = 0; i < flatParts.length; i++) {
    totalVerts += (flatParts[i].getAttribute('position') as THREE.BufferAttribute).count;
  }
  const mergedPos = new Float32Array(totalVerts * 3);
  let offset = 0;
  for (let i = 0; i < flatParts.length; i++) {
    const arr = (flatParts[i].getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
    mergedPos.set(arr, offset);
    offset += arr.length;
    flatParts[i].dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Monumental 4-sided faceted 3D Diamond (Losange 3D) mega-structure for Foucault Pendulum:
 * Elongated lethal blade below, beveled equatorial collar, tapered upper pyramid, and forged top shackle.
 */
function createPendulumDiamondGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const upper = new THREE.CylinderGeometry(0.02, 0.96, 1.38, 4);
  upper.rotateY(Math.PI / 4);
  upper.translate(0, 0.76, 0);
  parts.push(upper);

  const collar = new THREE.CylinderGeometry(1.06, 1.06, 0.24, 4);
  collar.rotateY(Math.PI / 4);
  collar.translate(0, 0.04, 0);
  parts.push(collar);

  const lower = new THREE.CylinderGeometry(0.96, 0.015, 1.88, 4);
  lower.rotateY(Math.PI / 4);
  lower.translate(0, -1.0, 0);
  parts.push(lower);

  const shackle = new THREE.BoxGeometry(0.38, 0.34, 0.22);
  shackle.translate(0, 1.52, 0);
  parts.push(shackle);

  return mergeFlatGeometries(parts);
}

/**
 * Architectural 4-sided Optical Diamond Prism with 4 detached refractor fins:
 * Elongated downward focal apex aims straight down into the beam, matching Magic Geometry's
 * high-contrast cel-shaded + #0E0E10 ink silhouette & prism_array icon.
 */
function createPrismCrystalGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const upperCrown = new THREE.CylinderGeometry(0.015, 0.70, 0.72, 4);
  upperCrown.rotateY(Math.PI / 4);
  upperCrown.translate(0, 0.38, 0);
  parts.push(upperCrown);

  const equator = new THREE.CylinderGeometry(0.70, 0.70, 0.06, 4);
  equator.rotateY(Math.PI / 4);
  equator.translate(0, -0.01, 0);
  parts.push(equator);

  const lowerApex = new THREE.CylinderGeometry(0.70, 0.012, 1.24, 4);
  lowerApex.rotateY(Math.PI / 4);
  lowerApex.translate(0, -0.66, 0);
  parts.push(lowerApex);

  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const finTop = new THREE.CylinderGeometry(0.008, 0.12, 0.38, 4);
    finTop.translate(0, 0.19, 0);
    const finBot = new THREE.CylinderGeometry(0.12, 0.008, 0.56, 4);
    finBot.translate(0, -0.28, 0);
    for (const seg of [finTop, finBot]) {
      seg.rotateY(Math.PI / 4);
      seg.rotateZ(-0.22);
      seg.rotateY(ang);
      seg.translate(Math.cos(ang) * 0.94, -0.14, Math.sin(ang) * 0.94);
      parts.push(seg);
    }
  }

  return mergeFlatGeometries(parts);
}

/**
 * Monumental Obsidian Architectural Arch for Orthogonal Guillotine:
 * Grounded at y = 0, spans x in [-1, +1] so scaling X by z.radius frames the exact execution zone.
 */
function createGuillotineArchGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  for (const side of [-1, 1]) {
    // Stepped obsidian pedestal base
    const base = new THREE.BoxGeometry(0.32, 0.24, 0.62);
    base.translate(side * 0.96, 0.12, 0);
    parts.push(base);

    const plinth = new THREE.BoxGeometry(0.26, 0.18, 0.52);
    plinth.translate(side * 0.96, 0.33, 0);
    parts.push(plinth);

    // Tall monumental column
    const col = new THREE.BoxGeometry(0.20, 2.18, 0.38);
    col.translate(side * 0.96, 1.48, 0);
    parts.push(col);

    // Inner grooved guide rail for the descending blade
    const rail = new THREE.BoxGeometry(0.06, 2.08, 0.14);
    rail.translate(side * 0.84, 1.42, 0);
    parts.push(rail);

    // Column capital cap
    const cap = new THREE.BoxGeometry(0.30, 0.16, 0.48);
    cap.translate(side * 0.96, 2.48, 0);
    parts.push(cap);
  }

  // Massive cantilevered obsidian lintel beam
  const lintel = new THREE.BoxGeometry(2.44, 0.32, 0.54);
  lintel.translate(0, 2.66, 0);
  parts.push(lintel);

  // Stepped architectural pediment & central diamond keystone
  const pediment = new THREE.BoxGeometry(1.36, 0.22, 0.42);
  pediment.translate(0, 2.91, 0);
  parts.push(pediment);

  const keystone = new THREE.CylinderGeometry(0.14, 0.34, 0.28, 4);
  keystone.rotateY(Math.PI / 4);
  keystone.translate(0, 3.14, 0);
  parts.push(keystone);

  return mergeFlatGeometries(parts);
}

/**
 * Heavy Beveled Asymmetric Guillotine Cleaver Blade:
 * Spans x in [-0.82, +0.82] with a sharp diagonal edge and heavy weighted upper counterweight beam.
 */
function createGuillotineCleaverGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.82, 0.46);
  bladeShape.lineTo(0.82, 0.46);
  bladeShape.lineTo(0.82, -0.14);
  bladeShape.lineTo(-0.82, -0.62);
  bladeShape.closePath();

  const blade = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.035,
    bevelSegments: 1,
  });
  blade.translate(0, 0, -0.04);
  parts.push(blade);

  // Thick upper counterweight crossbar
  const spine = new THREE.BoxGeometry(1.68, 0.18, 0.22);
  spine.translate(0, 0.52, 0);
  parts.push(spine);

  return mergeFlatGeometries(parts);
}

/**
 * Progressive architectural 3D Tesla Pylon turret geometry (Tiers 1 -> 5):
 * Base sits flush at y = 0; each rank grows taller, wider, and adds Tesla coils, fins & crown prongs.
 */
function createTeslaPylonGeometry(tier: 1 | 2 | 3 | 4 | 5): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const sides = tier >= 3 ? 8 : 6;
  const baseR = 0.72 + (tier - 1) * 0.14;
  const spireH = 2.02 + (tier - 1) * 0.42;

  // Lower foundation plinth
  const plinthH = 0.34 + (tier - 1) * 0.05;
  const plinth = new THREE.CylinderGeometry(baseR * 0.92, baseR * 1.08, plinthH, sides);
  plinth.translate(0, plinthH * 0.5, 0);
  parts.push(plinth);

  // Secondary stepped pedestal from Tier 3+
  if (tier >= 3) {
    const stepH = 0.32;
    const step = new THREE.CylinderGeometry(baseR * 0.7, baseR * 0.86, stepH, sides);
    step.translate(0, plinthH + stepH * 0.5, 0);
    parts.push(step);
  }

  // Central tapered architectural spire
  const spireTopR = 0.24 + (tier - 1) * 0.035;
  const spireBotR = 0.52 + (tier - 1) * 0.08;
  const spire = new THREE.CylinderGeometry(spireTopR, spireBotR, spireH, sides);
  spire.translate(0, spireH * 0.5, 0);
  parts.push(spire);

  // Stacked Tesla induction coil rings (Tier 2: 1 coil, Tier 3: 2, Tier 4: 3, Tier 5: 4)
  const coilCount = tier - 1;
  for (let c = 0; c < coilCount; c++) {
    const frac = 0.42 + (c / Math.max(1, coilCount)) * 0.44;
    const cy = spireH * frac;
    const coilR = (0.56 + (tier - 1) * 0.07) * (1.06 - c * 0.08);
    const coil = new THREE.TorusGeometry(coilR, 0.085 + tier * 0.008, 5, sides);
    coil.rotateX(Math.PI / 2);
    coil.translate(0, cy, 0);
    parts.push(coil);
  }

  // Radiating vertical armored stabilizer fins (Tier 3: 3 fins, Tier 4: 4 fins, Tier 5: 6 fins)
  const finCount = tier === 3 ? 3 : tier === 4 ? 4 : tier === 5 ? 6 : 0;
  for (let f = 0; f < finCount; f++) {
    const ang = (f / finCount) * Math.PI * 2;
    const finH = spireH * 0.58;
    const fin = new THREE.BoxGeometry(0.14, finH, 0.44 + tier * 0.04);
    fin.translate(0, finH * 0.5 + 0.16, baseR * 0.72);
    fin.rotateY(ang);
    parts.push(fin);
  }

  // Top collector emitter collar & upward Tesla crown prongs (Tier 2+ collar, Tier 4+ prongs)
  if (tier >= 2) {
    const collar = new THREE.CylinderGeometry(spireTopR * 1.45, spireTopR * 1.15, 0.24, sides);
    collar.translate(0, spireH - 0.08, 0);
    parts.push(collar);
  }
  const prongCount = tier === 4 ? 4 : tier === 5 ? 6 : 0;
  for (let p = 0; p < prongCount; p++) {
    const ang = (p / prongCount) * Math.PI * 2 + Math.PI / prongCount;
    const prongH = 0.62 + (tier - 4) * 0.18;
    const prong = new THREE.ConeGeometry(0.095, prongH, 4);
    prong.rotateX(0.32);
    prong.translate(0, spireH + prongH * 0.34, spireTopR * 1.55);
    prong.rotateY(ang);
    parts.push(prong);
  }

  return mergeFlatGeometries(parts);
}

/**
 * Subdivided 3D twin-sheet V-curtain standing vertically along local +Z (z in [-0.5, +0.5], y in [0, 1])
 * so the volumetric god-ray light stream rises directly out of the sinuous Whip Fracture ground crack.
 */
function createWhipLightCurtainGeometry(): THREE.BufferGeometry {
  const lenSegs = 72;
  const hSegs = 4;
  const positions: number[] = [];
  const uvs: number[] = [];

  // Narrow crisp V-tilt so scaling by scarW never splays panels meters apart
  const tilts = [-0.032, 0.032];
  for (let s = 0; s < tilts.length; s++) {
    const tilt = tilts[s];
    for (let iz = 0; iz < lenSegs; iz++) {
      const u0 = iz / lenSegs;
      const u1 = (iz + 1) / lenSegs;
      const z0 = u0 - 0.5;
      const z1 = u1 - 0.5;
      for (let iy = 0; iy < hSegs; iy++) {
        const v0 = iy / hSegs;
        const v1 = (iy + 1) / hSegs;
        const x0 = tilt * v0;
        const x1 = tilt * v1;

        // Two triangles per quad
        positions.push(
          x0, v0, z0,
          x0, v0, z1,
          x1, v1, z1,
          x0, v0, z0,
          x1, v1, z1,
          x1, v1, z0
        );
        uvs.push(
          u0, v0,
          u1, v0,
          u1, v1,
          u0, v0,
          u1, v1,
          u0, v1
        );
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function createMerkabaStarGeometry(radius: number): THREE.BufferGeometry {
  const raw1 = new THREE.TetrahedronGeometry(radius, 0);
  const raw2 = new THREE.TetrahedronGeometry(radius, 0);
  const t1 = raw1.index ? raw1.toNonIndexed() : raw1;
  const t2 = raw2.index ? raw2.toNonIndexed() : raw2;
  t2.rotateX(Math.PI);
  t2.rotateY(Math.PI * 0.333333);

  const p1 = t1.getAttribute('position') as THREE.BufferAttribute;
  const p2 = t2.getAttribute('position') as THREE.BufferAttribute;
  const merged = new Float32Array((p1.count + p2.count) * 3);
  merged.set(p1.array as Float32Array, 0);
  merged.set(p2.array as Float32Array, p1.count * 3);

  t1.dispose();
  t2.dispose();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(merged, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds one thick rectangular structural strut connecting two 3D vertices,
 * overlapping slightly at the corners for watertight 3D hollow cage armatures.
 */
function buildCageStrut(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  thickness: number
): THREE.BufferGeometry {
  const va = new THREE.Vector3(ax, ay, az);
  const vb = new THREE.Vector3(bx, by, bz);
  const dir = new THREE.Vector3().subVectors(vb, va);
  const len = dir.length();
  const geo = new THREE.BoxGeometry(thickness, len + thickness * 0.65, thickness);
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.normalize()
  );
  const mid = new THREE.Vector3().addVectors(va, vb).multiplyScalar(0.5);
  const mat = new THREE.Matrix4().compose(mid, quat, new THREE.Vector3(1, 1, 1));
  geo.applyMatrix4(mat);
  return geo;
}

/**
 * Thick 3D hollow cube cage pierced straight through ALL 6 faces (cube_artillery Elite).
 */
function createHollowCubeGeometry(): THREE.BufferGeometry {
  const h = 0.72;
  const t = 0.24;
  const verts: Array<[number, number, number]> = [
    [-h, -h, -h],
    [h, -h, -h],
    [h, h, -h],
    [-h, h, -h],
    [-h, -h, h],
    [h, -h, h],
    [h, h, h],
    [-h, h, h],
  ];
  const edges: Array<[number, number]> = [
    [0, 1], [1, 2], [2, 3], [3, 0],
    [4, 5], [5, 6], [6, 7], [7, 4],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];
  const parts = edges.map(([i, j]) =>
    buildCageStrut(verts[i][0], verts[i][1], verts[i][2], verts[j][0], verts[j][1], verts[j][2], t)
  );
  return mergeFlatGeometries(parts);
}

/**
 * Thick 3D hollow tetrahedron armature pierced through ALL 4 triangular faces (tetra_archer & prism_turret).
 */
function createHollowTriangleGeometry(): THREE.BufferGeometry {
  const s = 0.92;
  const t = 0.23;
  const verts: Array<[number, number, number]> = [
    [0, s * 1.12, 0],
    [s * 1.02, -s * 0.62, 0],
    [-s * 0.51, -s * 0.62, s * 0.88],
    [-s * 0.51, -s * 0.62, -s * 0.88],
  ];
  const edges: Array<[number, number]> = [
    [0, 1], [0, 2], [0, 3],
    [1, 2], [2, 3], [3, 1],
  ];
  const parts = edges.map(([i, j]) =>
    buildCageStrut(verts[i][0], verts[i][1], verts[i][2], verts[j][0], verts[j][1], verts[j][2], t)
  );
  return mergeFlatGeometries(parts);
}

/**
 * Wide-aperture gyroscopic dual interlocking torus cage (torus_sentinel Elite) — open hollow center for spiral charge.
 */
function createGyroTorusGeometry(): THREE.BufferGeometry {
  const r1 = new THREE.TorusGeometry(0.96, 0.19, 5, 10);
  r1.rotateX(0.58);
  const r2 = new THREE.TorusGeometry(0.8, 0.16, 5, 10);
  r2.rotateY(Math.PI * 0.5);
  r2.rotateZ(-0.58);
  return mergeFlatGeometries([r1, r2]);
}

/**
 * Thick 3D hollow octahedron cage pierced through ALL 8 diamond faces (octa_prism & orb_caster).
 */
function createOctaPrismGeometry(): THREE.BufferGeometry {
  const rx = 0.92;
  const ry = 1.24;
  const t = 0.19;
  const verts: Array<[number, number, number]> = [
    [0, ry, 0],
    [0, -ry, 0],
    [rx, 0, 0],
    [0, 0, rx],
    [-rx, 0, 0],
    [0, 0, -rx],
  ];
  const edges: Array<[number, number]> = [
    [0, 2], [0, 3], [0, 4], [0, 5],
    [1, 2], [1, 3], [1, 4], [1, 5],
    [2, 3], [3, 4], [4, 5], [5, 2],
  ];
  const parts = edges.map(([i, j]) =>
    buildCageStrut(verts[i][0], verts[i][1], verts[i][2], verts[j][0], verts[j][1], verts[j][2], t)
  );
  return mergeFlatGeometries(parts);
}

/**
 * Monumental hollow 3D pylon armature pierced through ALL 4 vertical faces (pylon_warden & chrono_sentinel).
 */
function createPylonWardenGeometry(): THREE.BufferGeometry {
  const wb = 0.64;
  const wt = 0.48;
  const h = 1.24;
  const t = 0.21;
  const verts: Array<[number, number, number]> = [
    [-wb, -h, -wb],
    [wb, -h, -wb],
    [wb, -h, wb],
    [-wb, -h, wb],
    [-wt, h, -wt],
    [wt, h, -wt],
    [wt, h, wt],
    [-wt, h, wt],
  ];
  const edges: Array<[number, number]> = [
    [0, 1], [1, 2], [2, 3], [3, 0],
    [4, 5], [5, 6], [6, 7], [7, 4],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];
  const parts = edges.map(([i, j]) =>
    buildCageStrut(verts[i][0], verts[i][1], verts[i][2], verts[j][0], verts[j][1], verts[j][2], t)
  );
  return mergeFlatGeometries(parts);
}

/**
 * Sleek elongated 4-sided crystal pyramid arrow pointing along +Z (fired by tetra_archer).
 */
function createEnemyArrowGeometry(): THREE.BufferGeometry {
  const body = new THREE.ConeGeometry(0.24, 1.48, 4);
  body.rotateY(Math.PI / 4);
  body.rotateX(Math.PI / 2);
  body.translate(0, 0, 0.14);

  const tail = new THREE.ConeGeometry(0.24, 0.42, 4);
  tail.rotateY(Math.PI / 4);
  tail.rotateX(-Math.PI / 2);
  tail.translate(0, 0, -0.81);

  return mergeFlatGeometries([body, tail]);
}

/**
 * Sculpted dark-outlined astral dart-cage for hostile enemy_orb projectiles:
 * Forward diamond spearhead + open equatorial swept crystal fins + tail spike, pointing along +Z.
 */
function createEnemyOrbGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Forward beveled spearhead (+Z)
  const nose = new THREE.ConeGeometry(0.24, 0.58, 4);
  nose.rotateY(Math.PI / 4);
  nose.rotateX(Math.PI / 2);
  nose.translate(0, 0, 0.36);
  parts.push(nose);

  // Rear tapered spike (-Z)
  const tail = new THREE.ConeGeometry(0.18, 0.4, 4);
  tail.rotateY(Math.PI / 4);
  tail.rotateX(-Math.PI / 2);
  tail.translate(0, 0, -0.42);
  parts.push(tail);

  // Swept lateral delta wings forming an open waist cradle around the luminous core
  for (const side of [-1, 1]) {
    const wing = new THREE.OctahedronGeometry(0.26, 0);
    wing.scale(1.52, 0.24, 0.88);
    wing.rotateY(side * -0.46);
    wing.translate(side * 0.26, 0, -0.04);
    parts.push(wing);
  }

  // Dorsal & ventral stabilizer keels (keeps dramatic silhouette under barrel-roll spin)
  for (const vert of [-1, 1]) {
    const keel = new THREE.OctahedronGeometry(0.21, 0);
    keel.scale(0.26, 1.38, 0.82);
    keel.rotateX(vert * 0.38);
    keel.translate(0, vert * 0.21, -0.05);
    parts.push(keel);
  }

  return mergeFlatGeometries(parts);
}

/**
 * Luminous spinning diamond core nestled inside the enemy_orb open frame.
 */
function createEnemyOrbCoreGeometry(): THREE.BufferGeometry {
  const core = new THREE.OctahedronGeometry(0.21, 0);
  const flat = toFlatGeometry(core);
  core.dispose();
  flat.scale(0.92, 0.92, 1.48);
  flat.translate(0, 0, 0.02);
  flat.computeVertexNormals();
  return flat;
}

/**
 * Sleek 4-faceted tapered needle wake aligned along +Z (head at +0.5, sharp tip at -0.5).
 */
function createEnemyWakeGeometry(): THREE.BufferGeometry {
  const cone = new THREE.ConeGeometry(0.32, 1.0, 4);
  cone.rotateY(Math.PI / 4);
  cone.rotateX(-Math.PI / 2);
  const flat = toFlatGeometry(cone);
  cone.dispose();
  return flat;
}

/**
 * Fortified cube with a single recessed front hangar hole (+X) from which mini-cubes deploy (cube_fort).
 */
function createCubeFortGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const wallT = 0.24;
  // Solid back wall (-X)
  const back = new THREE.BoxGeometry(wallT, 1.38, 1.38);
  back.translate(-0.57, 0, 0);
  parts.push(back);
  // Solid left & right flank walls (±Z)
  for (const sz of [-1, 1]) {
    const flank = new THREE.BoxGeometry(1.38, 1.38, wallT);
    flank.translate(0, 0, sz * 0.57);
    parts.push(flank);
  }
  // Solid floor & fortified roof (±Y)
  for (const sy of [-1, 1]) {
    const slab = new THREE.BoxGeometry(1.38, wallT, 1.38);
    slab.translate(0, sy * 0.57, 0);
    parts.push(slab);
  }
  // Front (+X) aperture frame leaving one centered square production opening
  const topLip = new THREE.BoxGeometry(0.26, 0.30, 1.38);
  topLip.translate(0.58, 0.54, 0);
  parts.push(topLip);
  const botLip = new THREE.BoxGeometry(0.26, 0.30, 1.38);
  botLip.translate(0.58, -0.54, 0);
  parts.push(botLip);
  for (const sz of [-1, 1]) {
    const jamb = new THREE.BoxGeometry(0.26, 0.80, 0.32);
    jamb.translate(0.58, 0, sz * 0.53);
    parts.push(jamb);
  }
  // 4 corner fortress bastions & roof battlements
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pillar = new THREE.BoxGeometry(0.28, 1.54, 0.28);
      pillar.translate(sx * 0.62, 0.04, sz * 0.62);
      parts.push(pillar);
    }
  }
  return mergeFlatGeometries(parts);
}

/**
 * Two stacked tetrahedra/pyramids separated by a central gap for the suspended electric orb (tetra_laser).
 */
function createTetraLaserGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Lower upright pyramid
  const lower = new THREE.ConeGeometry(0.76, 0.86, 3);
  lower.translate(0, -0.56, 0);
  parts.push(lower);
  // Upper stacked pyramid floating above the electric orb gap
  const upper = new THREE.ConeGeometry(0.68, 0.84, 3);
  upper.rotateY(Math.PI);
  upper.translate(0, 0.60, 0);
  parts.push(upper);
  // Subtle lower plinth trim ring
  const trim = new THREE.CylinderGeometry(0.72, 0.82, 0.12, 3);
  trim.translate(0, -0.96, 0);
  parts.push(trim);
  return mergeFlatGeometries(parts);
}

/**
 * Three nested concentric interlocking rings (torus_healer).
 */
function createTorusHealerGeometry(): THREE.BufferGeometry {
  const outer = new THREE.TorusGeometry(0.92, 0.12, 8, 22);
  outer.rotateX(Math.PI * 0.42);

  const middle = new THREE.TorusGeometry(0.64, 0.11, 8, 20);
  middle.rotateY(Math.PI * 0.36);
  middle.rotateX(-Math.PI * 0.24);

  const inner = new THREE.TorusGeometry(0.38, 0.095, 7, 16);
  inner.rotateZ(Math.PI * 0.28);
  inner.rotateY(-Math.PI * 0.44);

  return mergeFlatGeometries([outer, middle, inner]);
}

/**
 * Faceted octahedron flanked by 4 floating diamond summoner shards (octa_summoner).
 */
function createOctaSummonerGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const core = new THREE.OctahedronGeometry(0.78, 0);
  core.scale(0.92, 1.24, 0.92);
  parts.push(core);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const shard = new THREE.OctahedronGeometry(0.24, 0);
    shard.scale(0.85, 1.35, 0.85);
    shard.translate(Math.cos(a) * 0.96, 0.06 * (i % 2 === 0 ? 1 : -1), Math.sin(a) * 0.96);
    parts.push(shard);
  }
  return mergeFlatGeometries(parts);
}

/**
 * Reinforced diamond-belted bastion octahedron (octa_shielder).
 */
function createOctaShielderGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const core = new THREE.OctahedronGeometry(0.88, 0);
  core.scale(1.02, 1.15, 1.02);
  parts.push(core);
  const belt = new THREE.CylinderGeometry(1.06, 1.06, 0.22, 8);
  belt.rotateY(Math.PI / 8);
  parts.push(belt);
  const crown = new THREE.OctahedronGeometry(0.34, 0);
  crown.translate(0, 1.14, 0);
  parts.push(crown);
  return mergeFlatGeometries(parts);
}

/**
 * Stepped monolith spire crowned with dual Tesla induction coils and lightning finial (pylon_tesla).
 */
function createPylonTeslaGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const base = new THREE.CylinderGeometry(0.56, 0.72, 0.42, 4);
  base.rotateY(Math.PI / 4);
  base.translate(0, -0.78, 0);
  parts.push(base);

  const shaft = new THREE.CylinderGeometry(0.30, 0.48, 1.48, 4);
  shaft.rotateY(Math.PI / 4);
  shaft.translate(0, 0.08, 0);
  parts.push(shaft);

  const coilLow = new THREE.TorusGeometry(0.62, 0.085, 6, 8);
  coilLow.rotateX(Math.PI / 2);
  coilLow.translate(0, 0.34, 0);
  parts.push(coilLow);

  const coilHigh = new THREE.TorusGeometry(0.48, 0.08, 6, 8);
  coilHigh.rotateX(Math.PI / 2);
  coilHigh.translate(0, 0.68, 0);
  parts.push(coilHigh);

  const tip = new THREE.OctahedronGeometry(0.26, 0);
  tip.scale(0.85, 1.55, 0.85);
  tip.translate(0, 1.12, 0);
  parts.push(tip);

  return mergeFlatGeometries(parts);
}

/**
 * Ornate architectural stepped obelisk with fluted ribs and floating harmonic crown blocks (pylon_amplifier).
 */
function createPylonAmplifierGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Tiered stepped plinth
  const plinthA = new THREE.BoxGeometry(1.36, 0.28, 1.36);
  plinthA.translate(0, -0.92, 0);
  parts.push(plinthA);
  const plinthB = new THREE.BoxGeometry(1.06, 0.24, 1.06);
  plinthB.translate(0, -0.66, 0);
  parts.push(plinthB);
  // Central architectural core obelisk
  const core = new THREE.CylinderGeometry(0.42, 0.56, 1.65, 4);
  core.rotateY(Math.PI / 4);
  core.translate(0, 0.22, 0);
  parts.push(core);
  // 4 fluted exterior vertical buttress ribs
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const rib = new THREE.BoxGeometry(0.22, 1.52, 0.22);
    rib.translate(Math.cos(a) * 0.54, 0.12, Math.sin(a) * 0.54);
    parts.push(rib);
  }
  // Dual recessed harmonic collar rings
  for (const cy of [-0.08, 0.58]) {
    const collar = new THREE.BoxGeometry(1.12, 0.14, 1.12);
    collar.rotateY(Math.PI / 4);
    collar.translate(0, cy, 0);
    parts.push(collar);
  }
  // Sculpted crystalline crown apex
  const apex = new THREE.OctahedronGeometry(0.36, 0);
  apex.scale(0.9, 1.55, 0.9);
  apex.translate(0, 1.32, 0);
  parts.push(apex);
  return mergeFlatGeometries(parts);
}

/**
 * Hourglass Sanctum: Classic gilded twin-cone hourglass framed by 4 bronze pillars (chrono_warden).
 */
function createHourglassWardenGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const topCap = new THREE.CylinderGeometry(0.86, 0.86, 0.16, 8);
  topCap.translate(0, 1.06, 0);
  parts.push(topCap);
  const botCap = new THREE.CylinderGeometry(0.86, 0.86, 0.16, 8);
  botCap.translate(0, -1.06, 0);
  parts.push(botCap);
  const upperBulb = new THREE.CylinderGeometry(0.68, 0.1, 0.94, 6);
  upperBulb.translate(0, 0.49, 0);
  parts.push(upperBulb);
  const lowerBulb = new THREE.CylinderGeometry(0.1, 0.68, 0.94, 6);
  lowerBulb.translate(0, -0.49, 0);
  parts.push(lowerBulb);
  const waist = new THREE.TorusGeometry(0.24, 0.07, 4, 8);
  waist.rotateX(Math.PI / 2);
  parts.push(waist);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const col = new THREE.CylinderGeometry(0.075, 0.075, 2.02, 5);
    col.translate(Math.cos(a) * 0.72, 0, Math.sin(a) * 0.72);
    parts.push(col);
  }
  return mergeFlatGeometries(parts);
}

/**
 * Hourglass Sanctum: Elongated stasis-sniper hourglass needle with dual sighting rings (chrono_sniper).
 */
function createHourglassSniperGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const upper = new THREE.CylinderGeometry(0.46, 0.08, 1.15, 6);
  upper.translate(0, 0.58, 0);
  parts.push(upper);
  const lower = new THREE.CylinderGeometry(0.08, 0.46, 1.15, 6);
  lower.translate(0, -0.58, 0);
  parts.push(lower);
  const spire = new THREE.ConeGeometry(0.24, 0.72, 4);
  spire.translate(0, 1.48, 0);
  parts.push(spire);
  const ringA = new THREE.TorusGeometry(0.72, 0.065, 4, 12);
  ringA.rotateX(Math.PI / 2);
  ringA.translate(0, 0.25, 0);
  parts.push(ringA);
  const ringB = new THREE.TorusGeometry(0.56, 0.055, 4, 12);
  ringB.rotateX(Math.PI / 2);
  ringB.translate(0, -0.25, 0);
  parts.push(ringB);
  return mergeFlatGeometries(parts);
}

/**
 * Hourglass Sanctum: Swept chronometer blade-frame hourglass built for 20m/s dashes (chrono_lancer).
 */
function createHourglassLancerGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const upper = new THREE.CylinderGeometry(0.56, 0.1, 0.88, 4);
  upper.rotateY(Math.PI / 4);
  upper.translate(0, 0.46, 0);
  parts.push(upper);
  const lower = new THREE.CylinderGeometry(0.1, 0.56, 0.88, 4);
  lower.rotateY(Math.PI / 4);
  lower.translate(0, -0.46, 0);
  parts.push(lower);
  for (const s of [-1, 1]) {
    const fin = new THREE.OctahedronGeometry(0.36, 0);
    fin.scale(0.35, 2.35, 0.95);
    fin.translate(s * 0.68, 0.08, 0);
    parts.push(fin);
  }
  const crest = new THREE.OctahedronGeometry(0.32, 0);
  crest.scale(0.8, 1.4, 0.8);
  crest.translate(0, 1.24, 0);
  parts.push(crest);
  return mergeFlatGeometries(parts);
}

/**
 * Hourglass Sanctum: Phase-split twin hourglass suspended inside oblique gimbal halo (chrono_phantom).
 */
function createHourglassPhantomGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const upper = new THREE.ConeGeometry(0.58, 0.92, 5);
  upper.rotateX(Math.PI);
  upper.translate(0, 0.64, 0);
  parts.push(upper);
  const lower = new THREE.ConeGeometry(0.58, 0.92, 5);
  lower.translate(0, -0.64, 0);
  parts.push(lower);
  const core = new THREE.OctahedronGeometry(0.24, 0);
  parts.push(core);
  const halo = new THREE.TorusGeometry(0.86, 0.08, 4, 12);
  halo.rotateX(0.75);
  halo.rotateZ(0.45);
  parts.push(halo);
  return mergeFlatGeometries(parts);
}

/**
 * Hourglass Sanctum: Equatorial sundial hourglass with 4 cardinal compass spikes (chrono_dialist).
 */
function createHourglassDialistGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const upper = new THREE.CylinderGeometry(0.62, 0.12, 0.88, 8);
  upper.translate(0, 0.48, 0);
  parts.push(upper);
  const lower = new THREE.CylinderGeometry(0.12, 0.62, 0.88, 8);
  lower.translate(0, -0.48, 0);
  parts.push(lower);
  const dialRing = new THREE.TorusGeometry(0.95, 0.1, 4, 12);
  dialRing.rotateX(Math.PI / 2);
  parts.push(dialRing);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const spike = new THREE.ConeGeometry(0.16, 0.55, 4);
    spike.rotateZ(-Math.PI / 2);
    spike.rotateY(a);
    spike.translate(Math.cos(a) * 1.12, 0, Math.sin(a) * 1.12);
    parts.push(spike);
  }
  return mergeFlatGeometries(parts);
}

/**
 * Hourglass Sanctum: Double-chamber astrolabe hourglass with twin orthogonal rings (chrono_echo).
 */
function createHourglassEchoGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const upper = new THREE.CylinderGeometry(0.54, 0.09, 0.92, 6);
  upper.translate(0, 0.5, 0);
  parts.push(upper);
  const lower = new THREE.CylinderGeometry(0.09, 0.54, 0.92, 6);
  lower.translate(0, -0.5, 0);
  parts.push(lower);
  const gimbalA = new THREE.TorusGeometry(0.88, 0.075, 4, 14);
  gimbalA.rotateY(Math.PI / 4);
  parts.push(gimbalA);
  const gimbalB = new THREE.TorusGeometry(0.76, 0.065, 4, 14);
  gimbalB.rotateX(Math.PI / 2);
  parts.push(gimbalB);
  return mergeFlatGeometries(parts);
}

/**
 * Hourglass Sanctum: Architectural monumental sandglass stele (zero torus rings!)
 * Octagonal stepped plinth, twin hourglass chambers, central nexus diamond, 4 bronze columns, and spire apex.
 */
function createHourglassPropGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const basePlinth = new THREE.CylinderGeometry(0.84, 0.96, 0.22, 8);
  basePlinth.translate(0, 0.11, 0);
  parts.push(basePlinth);

  const lowerChamber = new THREE.CylinderGeometry(0.14, 0.68, 0.86, 6);
  lowerChamber.translate(0, 0.65, 0);
  parts.push(lowerChamber);

  const waistNexus = new THREE.OctahedronGeometry(0.24, 0);
  waistNexus.translate(0, 1.13, 0);
  parts.push(waistNexus);

  const upperChamber = new THREE.CylinderGeometry(0.68, 0.14, 0.86, 6);
  upperChamber.translate(0, 1.61, 0);
  parts.push(upperChamber);

  const topCornice = new THREE.CylinderGeometry(0.86, 0.84, 0.18, 8);
  topCornice.translate(0, 2.13, 0);
  parts.push(topCornice);

  const apexSpire = new THREE.ConeGeometry(0.22, 0.52, 4);
  apexSpire.rotateY(Math.PI / 4);
  apexSpire.translate(0, 2.48, 0);
  parts.push(apexSpire);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const strut = new THREE.CylinderGeometry(0.065, 0.065, 1.92, 5);
    strut.translate(Math.cos(a) * 0.68, 1.14, Math.sin(a) * 0.68);
    parts.push(strut);
  }
  return mergeFlatGeometries(parts);
}

/**
 * 6-sided faceted elongated crystal gem shaped like a spear/lance pointing along +Z.
 */
function createHexGemLanceGeometry(): THREE.BufferGeometry {
  const tipZ = 1.08;
  const girdleZ = 0.2;
  const tailZ = -0.82;
  const radius = 0.21;
  const sides = 6;

  const verts: number[] = [];
  const ring: Array<[number, number]> = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    ring.push([Math.cos(a) * radius, Math.sin(a) * radius * 0.88]);
  }

  for (let i = 0; i < sides; i++) {
    const [x0, y0] = ring[i];
    const [x1, y1] = ring[(i + 1) % sides];
    // Outward-facing CCW winding so normals point cleanly outward (not inside-out!)
    verts.push(0, 0, tipZ, x0, y0, girdleZ, x1, y1, girdleZ);
    verts.push(0, 0, tailZ, x1, y1, girdleZ, x0, y0, girdleZ);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Compact crisp beveled/chamfered white projectile cube with clean cel-shaded faces.
 */
function createChamferedCubeGeometry(size = 0.34): THREE.BufferGeometry {
  const half = size * 0.5;
  const bevel = size * 0.14;
  const s = new THREE.Shape();
  s.moveTo(-half + bevel, -half);
  s.lineTo(half - bevel, -half);
  s.lineTo(half, -half + bevel);
  s.lineTo(half, half - bevel);
  s.lineTo(half - bevel, half);
  s.lineTo(-half + bevel, half);
  s.lineTo(-half, half - bevel);
  s.lineTo(-half, -half + bevel);
  s.closePath();

  const extrudeDepth = size - bevel * 2;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: extrudeDepth,
    bevelEnabled: true,
    bevelSegments: 1,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
  });
  geo.center();
  const nonIndexed = geo.index ? geo.toNonIndexed() : geo;
  if (nonIndexed !== geo) geo.dispose();
  nonIndexed.computeVertexNormals();
  return nonIndexed;
}

function createFamiliarDroneGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Central tall diamond sentinel core
  const rawCore = new THREE.OctahedronGeometry(0.46, 0);
  const core = rawCore.index ? rawCore.toNonIndexed() : rawCore;
  core.scale(0.68, 1.48, 0.72);
  parts.push(core);

  // Twin swept-back architectural wing fins (gives a clear drone silhouette vs Satellites)
  for (const side of [-1, 1]) {
    const rawWing = new THREE.BoxGeometry(0.14, 0.72, 0.42);
    const wing = rawWing.index ? rawWing.toNonIndexed() : rawWing;
    wing.rotateZ(side * 0.28);
    wing.rotateY(side * 0.22);
    wing.translate(side * 0.56, 0.04, -0.14);
    parts.push(wing);
  }

  // Dorsal halo crest
  const rawCrest = new THREE.ConeGeometry(0.22, 0.44, 4);
  const crest = rawCrest.index ? rawCrest.toNonIndexed() : rawCrest;
  crest.translate(0, 0.72, 0);
  parts.push(crest);

  let totalVerts = 0;
  for (const p of parts) totalVerts += p.attributes.position.count;
  const merged = new Float32Array(totalVerts * 3);
  let offset = 0;
  for (const p of parts) {
    merged.set(p.attributes.position.array as Float32Array, offset);
    offset += p.attributes.position.count * 3;
    p.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(merged, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Light visual rework for Orbit satellites: sculpted faceted bipyramid core
 * encircled by a tilted architectural stabilizer ring and twin axial gyro fins.
 */
function createOrbitSatelliteGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Faceted elongated octahedral prism core
  const rawCore = new THREE.OctahedronGeometry(0.46, 0);
  const core = rawCore.index ? rawCore.toNonIndexed() : rawCore;
  core.scale(0.84, 1.18, 0.84);
  parts.push(core);

  // Tilted octagonal stabilizer collar ring
  const rawRing = new THREE.TorusGeometry(0.62, 0.068, 5, 8);
  const ring = rawRing.index ? rawRing.toNonIndexed() : rawRing;
  ring.rotateX(Math.PI * 0.42);
  ring.rotateZ(0.22);
  parts.push(ring);

  // Twin opposing beveled gyro fins along the orbital equator
  for (const side of [-1, 1]) {
    const rawFin = new THREE.OctahedronGeometry(0.24, 0);
    const fin = rawFin.index ? rawFin.toNonIndexed() : rawFin;
    fin.scale(1.35, 0.36, 0.52);
    fin.translate(side * 0.64, 0, 0);
    parts.push(fin);
  }

  let totalVerts = 0;
  for (const p of parts) totalVerts += p.attributes.position.count;
  const merged = new Float32Array(totalVerts * 3);
  let offset = 0;
  for (const p of parts) {
    merged.set(p.attributes.position.array as Float32Array, offset);
    offset += p.attributes.position.count * 3;
    p.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(merged, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted 3D faceted crystalline energy-shield barrier (90° arc in XZ, +Z leading prow)
/**
 * Sculpted 3D faceted elongated diamond spike ("spike de losange allongé")
 * featuring a razor-sharp leading prow, faceted diamond lateral wings,
 * crisp top and bottom spine ridges, and brutalist clay/crystal facets.
 */
function createAegisSpikeGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };

  // Vertices of the 3D faceted elongated diamond spike
  const prow = new THREE.Vector3(0, 0, 1.6); // Forward razor tip
  const tail = new THREE.Vector3(0, 0, -1.2); // Rear sharp tip
  const leftWing = new THREE.Vector3(-0.35, 0, 0.05); // Left lateral flange
  const rightWing = new THREE.Vector3(0.35, 0, 0.05); // Right lateral flange
  const topSpine = new THREE.Vector3(0, 0.24, 0.02); // Top ridge
  const botSpine = new THREE.Vector3(0, -0.24, 0.02); // Bottom ridge

  // Inner beveled diamond core vertices for faceted jewel aesthetic
  const prowMid = new THREE.Vector3(0, 0.08, 0.85);
  const prowMidBot = new THREE.Vector3(0, -0.08, 0.85);
  const tailMid = new THREE.Vector3(0, 0.08, -0.55);
  const tailMidBot = new THREE.Vector3(0, -0.08, -0.55);

  // Top Forward Faces
  pushTri(prow, rightWing, prowMid);
  pushTri(prowMid, rightWing, topSpine);
  pushTri(prow, prowMid, leftWing);
  pushTri(prowMid, topSpine, leftWing);

  // Top Rear Faces
  pushTri(tail, tailMid, rightWing);
  pushTri(tailMid, topSpine, rightWing);
  pushTri(tail, leftWing, tailMid);
  pushTri(tailMid, leftWing, topSpine);

  // Bottom Forward Faces
  pushTri(prow, prowMidBot, rightWing);
  pushTri(prowMidBot, botSpine, rightWing);
  pushTri(prow, leftWing, prowMidBot);
  pushTri(prowMidBot, leftWing, botSpine);

  // Bottom Rear Faces
  pushTri(tail, rightWing, tailMidBot);
  pushTri(tailMidBot, rightWing, botSpine);
  pushTri(tail, tailMidBot, leftWing);
  pushTri(tailMidBot, botSpine, leftWing);

  const baseGeo = new THREE.BufferGeometry();
  baseGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  baseGeo.computeVertexNormals();

  // Add sharp central faceted jewel crest
  const crest = new THREE.OctahedronGeometry(0.18, 0);
  crest.scale(0.65, 1.35, 1.85);
  crest.translate(0, 0.04, 0.05);

  return mergeFlatGeometries([baseGeo, crest]);
}

/**
 * 3D double-beveled faceted 5-pointed crystal shuriken with an authentic 5-pointed star hole
 * cut directly through its geometric center, bounded by interior architectural manifold walls.
 */
function createStarGeometry(): THREE.BufferGeometry {
  const edge: THREE.Vector3[] = [];
  const top: THREE.Vector3[] = [];
  const bottom: THREE.Vector3[] = [];
  const thickness = 0.06;
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI / 5;
    const x = Math.cos(angle), z = Math.sin(angle);
    const outer = i % 2 === 0 ? 0.55 : 0.23;
    const crest = i % 2 === 0 ? 0.39 : 0.17;
    edge.push(new THREE.Vector3(x * outer, 0, z * outer));
    top.push(new THREE.Vector3(x * crest, thickness, z * crest));
    bottom.push(new THREE.Vector3(x * crest, -thickness, z * crest));
  }

  const positions: number[] = [];
  const topCenter = new THREE.Vector3(0, thickness, 0);
  const bottomCenter = new THREE.Vector3(0, -thickness, 0);
  const triangle = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) =>
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  for (let i = 0; i < edge.length; i++) {
    const j = (i + 1) % edge.length;
    triangle(edge[i], top[j], edge[j]);
    triangle(edge[i], top[i], top[j]);
    triangle(edge[j], bottom[j], edge[i]);
    triangle(edge[i], bottom[j], bottom[i]);
    triangle(top[i], topCenter, top[j]);
    triangle(bottom[i], bottom[j], bottomCenter);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Meteorite atmospheric fire aura bubble envelope:
 * Translucent spherical re-entry plasma bow-shock sheath with turbulent flame noise
 * and incandescent molten orange to solar gold rim gradient.
 */
function createMeteorFireAuraMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;

      void main() {
        vLocalPos = position;
        vec3 shell = position;
        shell.z *= mix(1.7, 0.84, smoothstep(-1.0, 0.35, position.z));
        shell.xy *= mix(0.7, 1.0, smoothstep(-1.0, 0.15, position.z));
        #ifdef USE_INSTANCING
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(shell, 1.0);
          vNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        #else
          vec4 mvPosition = modelViewMatrix * vec4(shell, 1.0);
          vNormal = normalize(normalMatrix * normal);
        #endif
        vViewPos = mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;

      void main() {
        vec3 V = normalize(-vViewPos);
        vec3 N = normalize(vNormal);
        float fresnel = 1.0 - abs(dot(N, V));
        float rim = pow(fresnel, 1.65);

        // Turbulent plasma ripple
        float wave1 = sin(vLocalPos.x * 6.0 + uTime * 9.0);
        float wave2 = cos(vLocalPos.y * 6.0 - uTime * 7.5);
        float wave3 = sin(vLocalPos.z * 6.0 + uTime * 8.0);
        float plasma = 0.5 + 0.5 * (wave1 * wave2 * wave3);

        // Re-entry bow shock color gradient:
        // Deep molten crimson -> blazing solar orange -> brilliant gold core
        vec3 colRim = vec3(0.95, 0.18, 0.02);
        vec3 colMid = vec3(1.0, 0.52, 0.05);
        vec3 colHot = vec3(1.0, 0.94, 0.45);

        float intensity = clamp(rim * 1.5 + plasma * 0.35, 0.0, 1.0);
        vec3 finalCol = mix(colRim, colMid, smoothstep(0.15, 0.6, intensity));
        finalCol = mix(finalCol, colHot, smoothstep(0.6, 0.95, intensity));

        float front = smoothstep(-0.2, 0.78, vLocalPos.z);
        float wake = pow(plasma, 2.2) * (1.0 - front);
        float alpha = rim * (0.57 * front + 0.29 * wake);
        finalCol = mix(colMid, finalCol, front);
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
}

/**
 * Authentic Archimedean Truncated Octahedron (Permutohedron of order 4 / Voronoi BCC cell)
 * 14 faces: 8 regular hexagons + 6 squares, with 24 vertices and 36 crisp edges.
 */
function createTruncatedOctahedronGeometry(radius = 0.62): THREE.BufferGeometry {
  const scale = radius / Math.sqrt(5);
  const positions: number[] = [];

  const pushTri = (
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number
  ) => {
    positions.push(
      ax * scale, ay * scale, az * scale,
      bx * scale, by * scale, bz * scale,
      cx * scale, cy * scale, cz * scale
    );
  };

  // 1. Six Square Faces along the coordinate axes (+X, -X, +Y, -Y, +Z, -Z)
  // +X (x = 2): (2, 1, 0), (2, 0, 1), (2, -1, 0), (2, 0, -1)
  pushTri(2, 1, 0, 2, 0, 1, 2, -1, 0);
  pushTri(2, 1, 0, 2, -1, 0, 2, 0, -1);
  // -X (x = -2): (-2, 1, 0), (-2, 0, -1), (-2, -1, 0), (-2, 0, 1)
  pushTri(-2, 1, 0, -2, 0, -1, -2, -1, 0);
  pushTri(-2, 1, 0, -2, -1, 0, -2, 0, 1);

  // +Y (y = 2): (0, 2, 1), (1, 2, 0), (0, 2, -1), (-1, 2, 0)
  pushTri(0, 2, 1, 1, 2, 0, 0, 2, -1);
  pushTri(0, 2, 1, 0, 2, -1, -1, 2, 0);
  // -Y (y = -2): (0, -2, 1), (-1, -2, 0), (0, -2, -1), (1, -2, 0)
  pushTri(0, -2, 1, -1, -2, 0, 0, -2, -1);
  pushTri(0, -2, 1, 0, -2, -1, 1, -2, 0);

  // +Z (z = 2): (1, 0, 2), (0, 1, 2), (-1, 0, 2), (0, -1, 2)
  pushTri(1, 0, 2, 0, 1, 2, -1, 0, 2);
  pushTri(1, 0, 2, -1, 0, 2, 0, -1, 2);
  // -Z (z = -2): (1, 0, -2), (0, -1, -2), (-1, 0, -2), (0, 1, -2)
  pushTri(1, 0, -2, 0, -1, -2, -1, 0, -2);
  pushTri(1, 0, -2, -1, 0, -2, 0, 1, -2);

  // 2. Eight Regular Hexagonal Faces in the octants (sx, sy, sz in {-1, 1})
  const signs = [-1, 1];
  for (const sx of signs) {
    for (const sy of signs) {
      for (const sz of signs) {
        // Hexagon vertices in cyclic order around outward normal (sx, sy, sz)
        const v0 = [2 * sx, 1 * sy, 0];
        const v1 = [1 * sx, 2 * sy, 0];
        const v2 = [0, 2 * sy, 1 * sz];
        const v3 = [0, 1 * sy, 2 * sz];
        const v4 = [1 * sx, 0, 2 * sz];
        const v5 = [2 * sx, 0, 1 * sz];

        const nDot =
          sx * ((v1[1] - v0[1]) * (v2[2] - v0[2]) - (v1[2] - v0[2]) * (v2[1] - v0[1])) +
          sy * ((v1[2] - v0[2]) * (v2[0] - v0[0]) - (v1[0] - v0[0]) * (v2[2] - v0[2])) +
          sz * ((v1[0] - v0[0]) * (v2[1] - v0[1]) - (v1[1] - v0[1]) * (v2[0] - v0[0]));

        const h = nDot > 0 ? [v0, v1, v2, v3, v4, v5] : [v5, v4, v3, v2, v1, v0];
        pushTri(h[0][0], h[0][1], h[0][2], h[1][0], h[1][1], h[1][2], h[2][0], h[2][1], h[2][2]);
        pushTri(h[0][0], h[0][1], h[0][2], h[2][0], h[2][1], h[2][2], h[3][0], h[3][1], h[3][2]);
        pushTri(h[0][0], h[0][1], h[0][2], h[3][0], h[3][1], h[3][2], h[4][0], h[4][1], h[4][2]);
        pushTri(h[0][0], h[0][1], h[0][2], h[4][0], h[4][1], h[4][2], h[5][0], h[5][1], h[5][2]);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Faceted 8-tooth geometric sawblade disc with beveled blade teeth & raised octagonal central hub.
 */
/**
 * Sleek, watertight 3D beveled architectural throwing Disc (16-sided razor-edged chakram).
 * Single closed manifold with crisp bevel facets so the ink outline stays razor-clean with zero artifacts.
 */
function createSawDiscGeometry(): THREE.BufferGeometry {
  const segs = 16;
  const rOut = 0.92;
  const rMid = 0.66;
  const yMid = 0.11;
  const yCenter = 0.145;

  const positions: number[] = [];
  const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };

  const topCenter = new THREE.Vector3(0, yCenter, 0);
  const botCenter = new THREE.Vector3(0, -yCenter, 0);
  const outer: THREE.Vector3[] = [];
  const topMid: THREE.Vector3[] = [];
  const botMid: THREE.Vector3[] = [];

  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    outer.push(new THREE.Vector3(ca * rOut, 0, sa * rOut));
    topMid.push(new THREE.Vector3(ca * rMid, yMid, sa * rMid));
    botMid.push(new THREE.Vector3(ca * rMid, -yMid, sa * rMid));
  }

  for (let i = 0; i < segs; i++) {
    const next = (i + 1) % segs;
    // Top outer razor bevel (+Y outward)
    pushTri(outer[i], topMid[i], outer[next]);
    pushTri(topMid[i], topMid[next], outer[next]);
    // Top central face (+Y outward)
    pushTri(topMid[i], topCenter, topMid[next]);

    // Bottom outer razor bevel (-Y outward)
    pushTri(outer[i], outer[next], botMid[i]);
    pushTri(botMid[i], outer[next], botMid[next]);
    // Bottom central face (-Y outward)
    pushTri(botMid[i], botMid[next], botCenter);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Iconic towering brutalist Monolith slab (tall 1:3:6 architectural stele with stepped plinth,
 * flush flank ribs, and chiseled crown bevel — never a squat cube).
 */


function createTesseractMineGeometry(): THREE.BufferGeometry {
  // Crisp tactical hypercube silhouette: outer frame shell + angled inner core prism
  const parts: THREE.BufferGeometry[] = [];
  const bar = 0.11;
  const span = 0.72;
  const half = span * 0.5 - bar * 0.5;
  // 12 crisp outer hypercube frame struts
  for (const sy of [-half, half]) {
    for (const sz of [-half, half]) {
      const gx = new THREE.BoxGeometry(span, bar, bar);
      gx.translate(0, sy, sz);
      parts.push(gx);
    }
    for (const sx of [-half, half]) {
      const gz = new THREE.BoxGeometry(bar, bar, span);
      gz.translate(sx, sy, 0);
      parts.push(gz);
    }
  }
  for (const sx of [-half, half]) {
    for (const sz of [-half, half]) {
      const gy = new THREE.BoxGeometry(bar, span, bar);
      gy.translate(sx, 0, sz);
      parts.push(gy);
    }
  }
  const core = new THREE.OctahedronGeometry(0.24, 0);
  parts.push(core);
  return mergeFlatGeometries(parts);
}

const weaponChromaticUniforms = {
  uTime: { value: 0 },
  uEnergyColor: { value: new THREE.Color(0xffffff) },
  uHasTint: { value: 0 },
};

function injectChromaticRefraction(mat: THREE.MeshToonMaterial): void {
  mat.customProgramCacheKey = () => 'chromatic_refraction_toon_v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = weaponChromaticUniforms.uTime;
    shader.uniforms.uEnergyColor = weaponChromaticUniforms.uEnergyColor;
    shader.uniforms.uHasTint = weaponChromaticUniforms.uHasTint;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `
      #include <common>
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;
      `
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
      #include <dithering_fragment>
      vec3 viewDir = normalize(vViewPosition);
      // In Three.js vViewPosition points surface -> camera; dot with vNormal directly (no minus sign!)
      float NdotV = clamp(abs(dot(normalize(vNormal), viewDir)), 0.0, 1.0);
      float fresnel = pow(1.0 - NdotV, 2.2);

      // Rainbow spectral dispersion (mode normal arc-en-ciel multicolore):
      vec3 rainbow = 0.5 + 0.5 * cos(6.28318 * (fresnel * 1.8 + uTime * 0.4 + vec3(0.0, 0.33, 0.67)));

      // Palette harmonique adaptée si une couleur d'énergie est choisie:
      vec3 harmonicPalette = mix(uEnergyColor, vec3(1.0), fresnel * 0.55);
      vec3 chosenRefract = mix(rainbow, harmonicPalette, uHasTint);

      // Franges et éclats prismatiques vifs uniquement le long des arêtes:
      gl_FragColor.rgb += chosenRefract * fresnel * 0.58;
      `
    );
  };
}

function createInvertedHullGeometry(
  source: THREE.BufferGeometry,
  thickness: number
): THREE.BufferGeometry {
  const hull = source.clone();
  const posAttr = hull.getAttribute('position') as THREE.BufferAttribute;
  const normAttr = hull.getAttribute('normal') as THREE.BufferAttribute;
  const count = posAttr.count;

  const bucketForVert = new Uint32Array(count);
  const bucketMap = new Map<number, number>();
  const nxArr = new Float32Array(count);
  const nyArr = new Float32Array(count);
  const nzArr = new Float32Array(count);
  let bucketCount = 0;

  for (let i = 0; i < count; i++) {
    const qx = Math.round(posAttr.getX(i) * 500) + 65536;
    const qy = Math.round(posAttr.getY(i) * 500) + 65536;
    const qz = Math.round(posAttr.getZ(i) * 500) + 65536;
    const key = qx * 17179869184 + qy * 131072 + qz;
    let bi = bucketMap.get(key);
    if (bi === undefined) {
      bi = bucketCount++;
      bucketMap.set(key, bi);
    }
    bucketForVert[i] = bi;
    nxArr[bi] += normAttr.getX(i);
    nyArr[bi] += normAttr.getY(i);
    nzArr[bi] += normAttr.getZ(i);
  }

  for (let b = 0; b < bucketCount; b++) {
    const nx = nxArr[b];
    const ny = nyArr[b];
    const nz = nzArr[b];
    const lenSq = nx * nx + ny * ny + nz * nz;
    if (lenSq > 0.000001) {
      const invLen = 1 / Math.sqrt(lenSq);
      nxArr[b] = nx * invLen;
      nyArr[b] = ny * invLen;
      nzArr[b] = nz * invLen;
    } else {
      nxArr[b] = 0;
      nyArr[b] = 1;
      nzArr[b] = 0;
    }
  }

  for (let i = 0; i < count; i++) {
    const bi = bucketForVert[i];
    posAttr.setXYZ(
      i,
      posAttr.getX(i) + nxArr[bi] * thickness,
      posAttr.getY(i) + nyArr[bi] * thickness,
      posAttr.getZ(i) + nzArr[bi] * thickness
    );
  }
  posAttr.needsUpdate = true;
  return hull;
}

function createToonGradientTexture(): THREE.DataTexture {
  const bands = new Uint8Array([74, 166, 255]);
  const tex = new THREE.DataTexture(bands, 3, 1, THREE.RedFormat);
  tex.unpackAlignment = 1;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

let cachedMineralGrainCanvas: HTMLCanvasElement | null = null;
function getMineralGrainPatternCanvas(): HTMLCanvasElement {
  if (cachedMineralGrainCanvas) return cachedMineralGrainCanvas;
  const grainSize = 128;
  const c = document.createElement('canvas');
  c.width = grainSize;
  c.height = grainSize;
  const gctx = c.getContext('2d')!;
  for (let i = 0; i < 240; i++) {
    const x = (i * 53 + (i % 11) * 17) % grainSize;
    const y = (i * 89 + (i % 7) * 23) % grainSize;
    const w = i % 9 === 0 ? 4 : 2;
    gctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.032)' : 'rgba(255,255,255,0.045)';
    gctx.fillRect(x, y, w, 2);
  }
  cachedMineralGrainCanvas = c;
  return c;
}

function drawSeamlessAshlarSlabs(
  ctx: CanvasRenderingContext2D,
  size: number,
  colors: [string, string, string],
  staggered: boolean,
  bevelDark = 'rgba(0,0,0,0.08)',
  bevelLight = 'rgba(255,255,255,0.12)'
): void {
  const step = size / 4;
  ctx.fillStyle = colors[1];
  ctx.fillRect(0, 0, size, size);

  for (let gz = 0; gz < 4; gz++) {
    const rowOff = staggered && gz % 2 === 1 ? step * 0.5 : 0;
    const gxStart = staggered ? -1 : 0;
    const gxEnd = staggered ? 5 : 4;
    for (let gx = gxStart; gx < gxEnd; gx++) {
      const sx = gx * step + rowOff;
      const sy = gz * step;
      // Periodic modulo-4 tone hash guarantees gx=-1 and gx=3 share identical color across wrap seam
      const wx = ((gx % 4) + 4) % 4;
      const tone = (wx * 7 + gz * 13) & 3;
      ctx.fillStyle = tone === 0 ? colors[0] : tone === 2 ? colors[2] : colors[1];
      ctx.fillRect(sx, sy, step, step);

      // Subtle architectural top-left / bottom-right chamfer bevel
      ctx.strokeStyle = bevelDark;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(sx + 2, sy + step - 2);
      ctx.lineTo(sx + 2, sy + 2);
      ctx.lineTo(sx + step - 2, sy + 2);
      ctx.stroke();

      ctx.strokeStyle = bevelLight;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx + 4, sy + step - 3);
      ctx.lineTo(sx + step - 3, sy + step - 3);
      ctx.lineTo(sx + step - 3, sy + 4);
      ctx.stroke();
    }
  }

  const grainPat = ctx.createPattern(getMineralGrainPatternCanvas(), 'repeat');
  if (grainPat) {
    ctx.fillStyle = grainPat;
    ctx.fillRect(0, 0, size, size);
  }
}

function strokeSeamlessAshlarSeams(
  ctx: CanvasRenderingContext2D,
  size: number,
  staggered: boolean,
  color: string,
  lineWidth: number
): void {
  const step = size / 4;
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;

  for (let gz = 0; gz <= 4; gz++) {
    const py = gz * step;
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(size, py);
    ctx.stroke();

    if (gz < 4) {
      const rowOff = staggered && gz % 2 === 1 ? step * 0.5 : 0;
      for (let gx = 0; gx <= 4; gx++) {
        const px = gx * step + rowOff;
        if (px >= 0 && px <= size) {
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px, py + step);
          ctx.stroke();
        }
      }
    }
  }
}

function drawCustomMapStyleFloor(
  ctx: CanvasRenderingContext2D,
  size: number,
  mapStyleId: MapStyleId
): void {
  const step = size / 4;

  if (mapStyleId === 'christmas') {
    // Crisp frosted snow flagstones with serene glacier seams
    drawSeamlessAshlarSlabs(
      ctx,
      size,
      ['#DCEAF8', '#E7F1FC', '#F2F8FE'],
      true,
      'rgba(100,138,180,0.10)',
      'rgba(255,255,255,0.55)'
    );
    strokeSeamlessAshlarSeams(ctx, size, true, '#A8C4E2', 3.5);
    return;
  }

  if (mapStyleId === 'sakura_dusk') {
    // Serene Kyoto rose-ivory temple courtyard flagstones + sparse delicate fallen petals
    drawSeamlessAshlarSlabs(
      ctx,
      size,
      ['#ECD1DE', '#F4DDE7', '#F9E9F0'],
      false,
      'rgba(131,24,67,0.08)',
      'rgba(255,255,255,0.45)'
    );
    strokeSeamlessAshlarSeams(ctx, size, false, '#CDA2B7', 3.5);
    // Subtle temple inset hairline
    ctx.strokeStyle = 'rgba(157, 23, 77, 0.14)';
    ctx.lineWidth = 1.8;
    for (let gz = 0; gz < 4; gz++) {
      for (let gx = 0; gx < 4; gx++) {
        ctx.strokeRect(gx * step + 18, gz * step + 18, step - 36, step - 36);
      }
    }
    // Sparse, calm fallen sakura petals (safely inset from edges so zero wrap clipping)
    for (let i = 0; i < 16; i++) {
      const px = ((i * 223 + 71) % (size - 80)) + 40;
      const py = ((i * 349 + 113) % (size - 80)) + 40;
      const ang = (i * 1.31) % (Math.PI * 2);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ang);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(236,72,153,0.48)' : 'rgba(249,168,212,0.62)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 7.5, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    return;
  }

  if (mapStyleId === 'aurora_arctic') {
    // Mid-tone glacial slate-blue ice slabs with crisp translucent frost seams
    drawSeamlessAshlarSlabs(
      ctx,
      size,
      ['#274D66', '#2F5974', '#376684'],
      true,
      'rgba(8,25,38,0.18)',
      'rgba(186,230,253,0.16)'
    );
    // Subtle diagonal glacial specular facet inside each slab
    ctx.fillStyle = 'rgba(224, 242, 254, 0.055)';
    for (let gz = 0; gz < 4; gz++) {
      const rowOff = gz % 2 === 1 ? step * 0.5 : 0;
      for (let gx = -1; gx < 5; gx++) {
        const sx = gx * step + rowOff;
        const sy = gz * step;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + step * 0.65, sy);
        ctx.lineTo(sx, sy + step * 0.48);
        ctx.closePath();
        ctx.fill();
      }
    }
    strokeSeamlessAshlarSeams(ctx, size, true, '#19384D', 4.5);
    strokeSeamlessAshlarSeams(ctx, size, true, 'rgba(103, 232, 249, 0.34)', 1.6);
    return;
  }

  if (mapStyleId === 'obsidian_ember') {
    // 100% seamless volcanic basalt ashlar slabs with refined glowing ember mortar joints
    drawSeamlessAshlarSlabs(
      ctx,
      size,
      ['#392E2C', '#423533', '#4B3D3A'],
      true,
      'rgba(12,6,5,0.22)',
      'rgba(255,190,140,0.08)'
    );
    // Recessed dark mortar bed + understated molten ember thread along ashlar joints
    strokeSeamlessAshlarSeams(ctx, size, true, '#211816', 7);
    strokeSeamlessAshlarSeams(ctx, size, true, 'rgba(234, 88, 12, 0.46)', 3.2);
    strokeSeamlessAshlarSeams(ctx, size, true, 'rgba(253, 224, 71, 0.22)', 1.2);
    return;
  }

  if (mapStyleId === 'cyber_synthwave') {
    // Spacious, calm architectural twilight-indigo grid with sleek minimal neon hairline seams
    const largeStep = size / 2;
    ctx.fillStyle = '#31275A';
    ctx.fillRect(0, 0, size, size);
    for (let gz = 0; gz < 2; gz++) {
      for (let gx = 0; gx < 2; gx++) {
        ctx.fillStyle = (gx + gz) % 2 === 0 ? '#2D2454' : '#362B63';
        ctx.fillRect(gx * largeStep, gz * largeStep, largeStep, largeStep);
      }
    }
    const grainPat = ctx.createPattern(getMineralGrainPatternCanvas(), 'repeat');
    if (grainPat) {
      ctx.fillStyle = grainPat;
      ctx.fillRect(0, 0, size, size);
    }
    // Very faint violet quarter sub-seams for clean depth
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.14)';
    ctx.lineWidth = 1.6;
    for (let i = 1; i < 4; i += 2) {
      const p = i * step;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
    // Crisp, calm major cyan/magenta hairline grid (no busy diamonds or scanlines)
    for (let i = 0; i <= 2; i++) {
      const p = i * largeStep;
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.14)';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.46)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(236, 72, 153, 0.14)';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(236, 72, 153, 0.46)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
    }
    // Minimal clean node accents at major intersections
    ctx.fillStyle = 'rgba(224, 242, 254, 0.58)';
    for (let gz = 0; gz <= 2; gz++) {
      for (let gx = 0; gx <= 2; gx++) {
        ctx.beginPath();
        ctx.arc(gx * largeStep, gz * largeStep, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return;
  }

  if (mapStyleId === 'gilded_marble') {
    // Luminous cream Carrara marble slabs with delicate mineral veining & thin antique-gold joints
    drawSeamlessAshlarSlabs(
      ctx,
      size,
      ['#F2E9D8', '#FAF5EB', '#FDF9F2'],
      true,
      'rgba(139,115,85,0.08)',
      'rgba(255,255,255,0.6)'
    );
    // Subtle soft mineral veining contained inside each slab
    ctx.strokeStyle = 'rgba(139, 115, 85, 0.11)';
    ctx.lineWidth = 2.4;
    for (let gz = 0; gz < 4; gz++) {
      const rowOff = gz % 2 === 1 ? step * 0.5 : 0;
      for (let gx = -1; gx < 5; gx++) {
        const sx = gx * step + rowOff;
        const sy = gz * step;
        ctx.beginPath();
        ctx.moveTo(sx + 26, sy + step - 24);
        ctx.bezierCurveTo(
          sx + step * 0.36,
          sy + step * 0.58,
          sx + step * 0.64,
          sy + step * 0.42,
          sx + step - 26,
          sy + 26
        );
        ctx.stroke();
      }
    }
    strokeSeamlessAshlarSeams(ctx, size, true, 'rgba(180, 83, 9, 0.44)', 3.6);
    strokeSeamlessAshlarSeams(ctx, size, true, 'rgba(250, 204, 21, 0.28)', 1.3);
    return;
  }

  if (mapStyleId === 'toxic_bunker') {
    // Weathered mid-dark industrial olive-steel plates + understated corner rivets + faint lime seal
    drawSeamlessAshlarSlabs(
      ctx,
      size,
      ['#334035', '#3B4A3D', '#435446'],
      false,
      'rgba(10,16,11,0.22)',
      'rgba(217,249,157,0.08)'
    );
    // Understated steel rivets inset at plate corners
    ctx.fillStyle = 'rgba(163, 189, 165, 0.32)';
    const rOff = 24;
    for (let gz = 0; gz < 4; gz++) {
      for (let gx = 0; gx < 4; gx++) {
        const sx = gx * step;
        const sy = gz * step;
        for (const [rx, ry] of [
          [sx + rOff, sy + rOff],
          [sx + step - rOff, sy + rOff],
          [sx + rOff, sy + step - rOff],
          [sx + step - rOff, sy + step - rOff],
        ]) {
          ctx.beginPath();
          ctx.arc(rx, ry, 3.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    strokeSeamlessAshlarSeams(ctx, size, false, '#1E2820', 5.5);
    strokeSeamlessAshlarSeams(ctx, size, false, 'rgba(163, 230, 53, 0.24)', 1.6);
    return;
  }

  if (mapStyleId === 'astral_blueprint') {
    // Clean architectural Prussian cyanotype drafting sheet with calm white hairlines
    const largeStep = size / 2;
    ctx.fillStyle = '#1E478F';
    ctx.fillRect(0, 0, size, size);
    const grainPat = ctx.createPattern(getMineralGrainPatternCanvas(), 'repeat');
    if (grainPat) {
      ctx.fillStyle = grainPat;
      ctx.fillRect(0, 0, size, size);
    }
    // Fine calm architectural sub-grid (8x8)
    const fine = size / 8;
    ctx.strokeStyle = 'rgba(191, 219, 254, 0.11)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i <= 8; i++) {
      const p = i * fine;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
    // Crisp major blueprint drafting lines (2x2)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.lineWidth = 2.8;
    for (let i = 0; i <= 2; i++) {
      const p = i * largeStep;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
    // Minimal white '+' registration ticks at major intersections
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.56)';
    ctx.lineWidth = 2.4;
    for (let gz = 0; gz <= 2; gz++) {
      for (let gx = 0; gx <= 2; gx++) {
        const rx = gx * largeStep;
        const ry = gz * largeStep;
        ctx.beginPath();
        ctx.moveTo(rx - 14, ry);
        ctx.lineTo(rx + 14, ry);
        ctx.moveTo(rx, ry - 14);
        ctx.lineTo(rx, ry + 14);
        ctx.stroke();
      }
    }
    return;
  }
}

function createSlabFloorTexture(
  biome: ClayBiome,
  arenaId: SpawnArenaId = 'base',
  mapStyleId: MapStyleId = 'default'
): THREE.CanvasTexture {
  const texSize = 512;
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = texSize;
  canvas.height = texSize;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(texSize / size, texSize / size);

  if (mapStyleId !== 'default') {
    drawCustomMapStyleFloor(ctx, size, mapStyleId);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(10, 10);
    return tex;
  }

  const base = new THREE.Color(biome.floorHex);
  if (arenaId === 'abyss') {
    base.setHex(0x262d42);
  } else if (arenaId === 'hourglass_sanctum') {
    base.setHex(0x202536);
  } else if (arenaId === 'fog_desert') {
    base.setHex(0xe5dac2);
  } else if (arenaId === 'colossal_island') {
    base.setHex(0xd4dfda);
  } else if (arenaId === 'columns_zone') {
    base.setHex(0xcccfd6);
  } else {
    base.setHex(0xe4e5e8);
  }
  const isDarkArena = arenaId === 'abyss' || arenaId === 'hourglass_sanctum';
  const darker = base.clone().multiplyScalar(isDarkArena ? 0.84 : 0.935);
  const deepSeam = base.clone().multiplyScalar(isDarkArena ? 0.62 : 0.84);
  const lighter = base.clone().lerp(new THREE.Color(0xffffff), isDarkArena ? 0.16 : 0.22);
  const line = new THREE.Color(biome.gridHex);
  if (arenaId === 'abyss') {
    line.setHex(0x6172a3);
  } else if (arenaId === 'hourglass_sanctum') {
    line.setHex(0xd4af37);
  } else if (arenaId === 'fog_desert') {
    line.setHex(0xb0986d);
  } else if (arenaId === 'colossal_island') {
    line.setHex(0x768d83);
  } else if (arenaId === 'columns_zone') {
    line.setHex(0x7a808e);
  } else {
    line.setHex(0x8890a0);
  }

  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, size, size);

  const step = size / 4;

  // Brutalist sculpted architectural slabs with subtle ashlar tonal shift + chamfered bevels
  for (let gz = 0; gz < 4; gz++) {
    const rowOffset = gz % 2 === 1 ? step * 0.5 : 0;
    for (let gx = -1; gx < 5; gx++) {
      const sx = gx * step + rowOffset;
      const sy = gz * step;
      const toneShift = ((gx * 7 + gz * 13) & 3);
      if (toneShift === 0) {
        ctx.fillStyle = `#${darker.getHexString()}`;
        ctx.fillRect(sx, sy, step, step);
      } else if (toneShift === 2) {
        ctx.fillStyle = `rgba(255,255,255,0.065)`;
        ctx.fillRect(sx, sy, step, step);
      }

      // Recessed top-left bevel shadow & bottom-right stone edge highlight
      ctx.strokeStyle = `rgba(0,0,0,0.08)`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx + 2, sy + step - 2);
      ctx.lineTo(sx + 2, sy + 2);
      ctx.lineTo(sx + step - 2, sy + 2);
      ctx.stroke();

      ctx.strokeStyle = `#${lighter.getHexString()}`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx + 4, sy + step - 3);
      ctx.lineTo(sx + step - 3, sy + step - 3);
      ctx.lineTo(sx + step - 3, sy + 4);
      ctx.stroke();

      // Subtle inner architectural hairline inset
      ctx.strokeStyle = `rgba(0,0,0,0.05)`;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(sx + 18, sy + 18, step - 36, step - 36);
    }
  }

  // Tile pre-baked stone & travertine mineral grain pattern (replaces 6,500 fillRect calls)
  const grainPat = ctx.createPattern(getMineralGrainPatternCanvas(), 'repeat');
  if (grainPat) {
    ctx.fillStyle = grainPat;
    ctx.fillRect(0, 0, size, size);
  }

  // Faction-specific incised architectural floor geometry
  ctx.strokeStyle = `rgba(${Math.round(line.r * 255)}, ${Math.round(line.g * 255)}, ${Math.round(line.b * 255)}, ${arenaId === 'abyss' ? 0.56 : 0.46})`;
  if (arenaId === 'fog_desert') {
    // Triangular / Tetrahedral grid incisions
    ctx.lineWidth = 2.6;
    for (let gz = 0; gz < 4; gz++) {
      const rowOffset = gz % 2 === 1 ? step * 0.5 : 0;
      for (let gx = -1; gx < 5; gx++) {
        const sx = gx * step + rowOffset;
        const sy = gz * step;
        ctx.beginPath();
        ctx.moveTo(sx + step * 0.5, sy + 24);
        ctx.lineTo(sx + step - 24, sy + step - 24);
        ctx.lineTo(sx + 24, sy + step - 24);
        ctx.closePath();
        ctx.stroke();
      }
    }
  } else if (arenaId === 'hourglass_sanctum') {
    // Les Sabliers: Gilded astronomical astrolabe & 12-hour geometric sundial engravings + temporal-blue cardinal ticks
    const cx = size * 0.5;
    const cy = size * 0.5;
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.56)';
    ctx.lineWidth = 3.0;
    for (const r of [92, 196, 324, 448]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    // 12 radial sundial hour spokes & crisp gilded tick marks
    for (let h = 0; h < 12; h++) {
      const a = (h / 12) * Math.PI * 2;
      const isCardinal = h % 3 === 0;
      ctx.strokeStyle = isCardinal ? 'rgba(56, 189, 248, 0.52)' : 'rgba(212, 175, 55, 0.42)';
      ctx.lineWidth = isCardinal ? 3.2 : 2.0;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 92, cy + Math.sin(a) * 92);
      ctx.lineTo(cx + Math.cos(a) * 448, cy + Math.sin(a) * 448);
      ctx.stroke();
    }
    // Central hourglass sigil inlaid in the astrolabe hub
    ctx.strokeStyle = 'rgba(245, 208, 108, 0.65)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(cx - 56, cy - 68);
    ctx.lineTo(cx + 56, cy - 68);
    ctx.lineTo(cx - 56, cy + 68);
    ctx.lineTo(cx + 56, cy + 68);
    ctx.closePath();
    ctx.stroke();
  } else if (arenaId === 'abyss') {
    // Concentric Torus ring engravings per quadrant + central medallion
    ctx.lineWidth = 2.8;
    for (let gz = 0; gz < 2; gz++) {
      for (let gx = 0; gx < 2; gx++) {
        const cx = gx * (size * 0.5) + size * 0.25;
        const cy = gz * (size * 0.5) + size * 0.25;
        for (const r of [56, 128, 200]) {
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
  } else if (arenaId === 'colossal_island') {
    // Octahedral diamond + hexagonal prism facets
    ctx.lineWidth = 2.5;
    for (let gx = 0; gx < 4; gx++) {
      for (let gz = 0; gz < 4; gz++) {
        const cx = gx * step + step * 0.5;
        const cy = gz * step + step * 0.5;
        const r = step * 0.34;
        ctx.beginPath();
        ctx.moveTo(cx, cy - r);
        ctx.lineTo(cx + r, cy);
        ctx.lineTo(cx, cy + r);
        ctx.lineTo(cx - r, cy);
        ctx.closePath();
        ctx.stroke();
      }
    }
  } else if (biome.floorStyle === 'circuit_matrix') {
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 4; i++) {
      const c = i * step + step * 0.5;
      ctx.beginPath();
      ctx.moveTo(c, 0);
      ctx.lineTo(c, size);
      ctx.moveTo(0, c);
      ctx.lineTo(size, c);
      ctx.stroke();
    }
  } else if (biome.floorStyle === 'hex_mosaic') {
    ctx.lineWidth = 2.5;
    for (let gx = 0; gx < 4; gx++) {
      for (let gz = 0; gz < 4; gz++) {
        const cx = gx * step + step * 0.5;
        const cy = gz * step + step * 0.5;
        const r = step * 0.36;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
  } else if (biome.floorStyle === 'strata_plates') {
    ctx.lineWidth = 2.2;
    for (let i = 1; i < 16; i++) {
      const p = i * (size / 16);
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
  } else if (biome.floorStyle === 'concentric_rings') {
    ctx.lineWidth = 2.4;
    const cx = size * 0.5;
    const cy = size * 0.5;
    for (const r of [110, 220, 340, 460]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    // Kingdoms of Cubes (base): Crisp nested cube bezels inside slabs
    ctx.lineWidth = 2.2;
    for (let gz = 0; gz < 4; gz++) {
      const rowOffset = gz % 2 === 1 ? step * 0.5 : 0;
      for (let gx = -1; gx < 5; gx++) {
        const sx = gx * step + rowOffset;
        const sy = gz * step;
        ctx.strokeRect(sx + 48, sy + 48, step - 96, step - 96);
      }
    }
  }

  // Primary deep ashlar stone joints
  ctx.strokeStyle = `#${deepSeam.getHexString()}`;
  ctx.lineWidth = 4;
  for (let gz = 0; gz <= 4; gz++) {
    const py = gz * step;
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(size, py);
    ctx.stroke();

    if (gz < 4) {
      const rowOffset = gz % 2 === 1 ? step * 0.5 : 0;
      for (let gx = 0; gx <= 4; gx++) {
        const px = (gx * step + rowOffset) % size;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, py + step);
        ctx.stroke();
      }
    }
  }

  // Fine neutral intersection hairlines (subtle monochrome architectural marks)
  ctx.strokeStyle = `#${line.getHexString()}`;
  ctx.lineWidth = 2;
  for (let gz = 0; gz < 4; gz++) {
    const rowOffset = gz % 2 === 1 ? step * 0.5 : 0;
    for (let gx = 0; gx < 4; gx++) {
      const cx = (gx * step + rowOffset + step * 0.5) % size;
      const cy = gz * step + step * 0.5;
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy);
      ctx.lineTo(cx + 8, cy);
      ctx.moveTo(cx, cy - 8);
      ctx.lineTo(cx, cy + 8);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 6, 32, 32, 28);
  grad.addColorStop(0, 'rgba(10, 10, 14, 0.54)');
  grad.addColorStop(0.68, 'rgba(10, 10, 14, 0.36)');
  grad.addColorStop(1, 'rgba(10, 10, 14, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(32, 32, 28, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHollowShadowRingTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.strokeStyle = 'rgba(14, 14, 16, 0.28)';
  ctx.lineWidth = 7;
  ctx.strokeRect(12, 12, 40, 40);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface FloorHoleUniforms {
  uHolesEnabled: { value: number };
  uHoleOffset: { value: THREE.Vector2 };
  uHoleTime: { value: number };
  uFloorDetail: { value: number };
  uGlitchIntensity: { value: number };
}

function attachGroundBiomeShader(
  mat: THREE.MeshLambertMaterial | THREE.MeshToonMaterial,
  holeUniforms?: FloorHoleUniforms
): void {
  mat.customProgramCacheKey = () => (holeUniforms ? 'ground_biome_holes_v1' : 'ground_biome_v1');
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uAbyssMode = abyssLightUniforms.uAbyssMode;
    shader.uniforms.uAbyssLightCount = abyssLightUniforms.uAbyssLightCount;
    shader.uniforms.uAbyssLights = abyssLightUniforms.uAbyssLights;
    shader.uniforms.uAbyssLightColors = abyssLightUniforms.uAbyssLightColors;
    if (holeUniforms) {
      shader.uniforms.uHolesEnabled = holeUniforms.uHolesEnabled;
      shader.uniforms.uHoleOffset = holeUniforms.uHoleOffset;
      shader.uniforms.uHoleTime = holeUniforms.uHoleTime;
      shader.uniforms.uFloorDetail = holeUniforms.uFloorDetail;
      shader.uniforms.uGlitchIntensity = holeUniforms.uGlitchIntensity;
    }

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBiomeWorldPos;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        {
          vec4 biomeWp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            biomeWp = instanceMatrix * biomeWp;
          #endif
          biomeWp = modelMatrix * biomeWp;
          vBiomeWorldPos = biomeWp.xyz;
        }`
      );

    const holeUniformDecl = holeUniforms
      ? `
uniform float uHolesEnabled;
uniform vec2 uHoleOffset;
uniform float uHoleTime;
uniform float uFloorDetail;
uniform float uGlitchIntensity;

float colossalHoleField(vec2 p, vec2 off) {
  vec2 q = p + off;
  vec2 warp = vec2(
    sin(q.y * 0.031 + q.x * 0.017) * 9.5 + cos(q.x * 0.023 - q.y * 0.039) * 6.2,
    cos(q.x * 0.029 - q.y * 0.019) * 9.5 + sin(q.y * 0.021 + q.x * 0.037) * 6.2
  );
  vec2 w = q + warp;
  float organic =
    sin(w.x * 0.043 + w.y * 0.019) * 0.34 +
    cos(w.x * 0.021 - w.y * 0.047) * 0.30 +
    sin(w.x * 0.056 - w.y * 0.041 + 1.3) * 0.19 +
    cos(w.x * 0.034 + w.y * 0.062 - 0.8) * 0.13 +
    sin(w.x * 0.082 + w.y * 0.051 + 2.1) * 0.06 -
    0.17;
  vec2 orgP = vec2(p.x + sin(p.y * 0.09) * 2.2, p.y + cos(p.x * 0.09) * 2.2);
  float originSafe = smoothstep(14.5, 27.0, length(orgP));
  return mix(-0.52, organic, originSafe);
}
`
      : '';

    const biomeFragFns = `
varying vec3 vBiomeWorldPos;
uniform float uAbyssMode;
uniform int uAbyssLightCount;
uniform vec4 uAbyssLights[16];
uniform vec3 uAbyssLightColors[16];
${holeUniformDecl}

float biomeHash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float biomeNoise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(biomeHash21(i), biomeHash21(i + vec2(1.0, 0.0)), u.x),
    mix(biomeHash21(i + vec2(0.0, 1.0)), biomeHash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float biomeFbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * biomeNoise2(p);
    p = p * 2.03 + vec2(17.1, 9.4);
    a *= 0.5;
  }
  return v;
}
`;

    const holeFragLogic = holeUniforms
      ? `
        if (uHolesEnabled > 0.5) {
          const float HOLE_TH = -0.02;
          vec2 p0 = vBiomeWorldPos.xz;
          float f0 = colossalHoleField(p0, uHoleOffset);
          float eps = 0.25;
          vec2 grad0 = vec2(
            colossalHoleField(p0 + vec2(eps, 0.0), uHoleOffset) - colossalHoleField(p0 - vec2(eps, 0.0), uHoleOffset),
            colossalHoleField(p0 + vec2(0.0, eps), uHoleOffset) - colossalHoleField(p0 - vec2(0.0, eps), uHoleOffset)
          ) / (2.0 * eps);
          float gLen0 = max(0.045, length(grad0));
          float sd0 = (f0 - HOLE_TH) / gLen0;

          if (sd0 <= 0.0) {
            // Crisp dark architectural ink outline along the solid rim of each carved hole
            float rimMask = 1.0 - smoothstep(0.06, 0.24, -sd0);
            gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.045, 0.05, 0.07), rimMask * 0.92);
          } else if (uFloorDetail < 0.5) {
            // Fast surface cliff lip + void path for Very Low / Medium hardware
            float edgeLip = 1.0 - smoothstep(0.0, 0.45, sd0);
            gl_FragColor.rgb = mix(vec3(0.045, 0.055, 0.085), vec3(0.24, 0.26, 0.31), edgeLip * 0.72);
          } else {
            // Isometric 3D cliff extrusion raymarch down into the cut slab thickness!
            // Camera sits at (+42, +38, +42) -> ray going downward shifts XZ by (-42/38, -42/38) per meter of depth
            vec2 rayXZPerMeter = vec2(-1.10526, -1.10526);
            float slabDepth = 3.8;
            bool hitWall = false;
            float hitFrac = 1.0;
            vec2 hitP = p0;

            for (int stepIdx = 1; stepIdx <= 14; stepIdx++) {
              float frac = float(stepIdx) / 14.0;
              vec2 pStep = p0 + rayXZPerMeter * (frac * slabDepth);
              if (colossalHoleField(pStep, uHoleOffset) <= HOLE_TH) {
                // 4-step binary bisection for smooth stair-free 3D cliff depth
                float lo = float(stepIdx - 1) / 14.0;
                float hi = frac;
                for (int b = 0; b < 4; b++) {
                  float mid = 0.5 * (lo + hi);
                  if (colossalHoleField(p0 + rayXZPerMeter * (mid * slabDepth), uHoleOffset) <= HOLE_TH) {
                    hi = mid;
                  } else {
                    lo = mid;
                  }
                }
                hitWall = true;
                hitFrac = hi;
                hitP = p0 + rayXZPerMeter * (hi * slabDepth);
                break;
              }
            }

            if (hitWall) {
              vec2 wg = vec2(
                colossalHoleField(hitP + vec2(eps, 0.0), uHoleOffset) - colossalHoleField(hitP - vec2(eps, 0.0), uHoleOffset),
                colossalHoleField(hitP + vec2(0.0, eps), uHoleOffset) - colossalHoleField(hitP - vec2(0.0, eps), uHoleOffset)
              );
              vec2 wn = normalize(wg + vec2(0.0001));
              float sunDot = dot(wn, normalize(vec2(0.68, 0.73))) * 0.5 + 0.5;
              float strata = 0.92 + 0.08 * sin(hitFrac * 24.0);
              vec3 wallLight = vec3(0.56, 0.58, 0.62);
              vec3 wallDark = vec3(0.24, 0.26, 0.31);
              vec3 wallCol = mix(wallDark, wallLight, sunDot) * strata;
              // Darken wall progressively as it plunges into the chasm
              wallCol = mix(wallCol, vec3(0.06, 0.07, 0.11), pow(hitFrac, 1.35) * 0.78);
              // Crisp dark ink lip right at the top rim and bottom ledge
              float lip = 1.0 - smoothstep(0.04, 0.16, hitFrac);
              wallCol = mix(wallCol, vec3(0.04, 0.045, 0.06), lip * 0.55);
              gl_FragColor.rgb = wallCol;
            } else {
              // Deep dark chasm void beneath the cutout floor with subtle drifting dark mist
              float abyssMist = biomeFbm(p0 * 0.055 + vec2(uHoleTime * 0.04, -uHoleTime * 0.03));
              vec3 voidDeep = vec3(0.045, 0.055, 0.085);
              vec3 voidMist = vec3(0.11, 0.13, 0.18);
              gl_FragColor.rgb = mix(voidDeep, voidMist, smoothstep(0.32, 0.78, abyssMist) * 0.55);
            }
          }
        }
      `
      : '';

    const glitchFragLogic = holeUniforms
      ? `
        if (uGlitchIntensity > 0.01) {
          float gx = floor(vBiomeWorldPos.x * 1.45);
          float gz = floor(vBiomeWorldPos.z * 1.45);
          float gCell = biomeHash21(vec2(gx, gz) + floor(uHoleTime * 5.0));
          float scan = step(0.88 - uGlitchIntensity * 0.22, gCell);
          float stripe = step(0.84, sin(vBiomeWorldPos.z * 3.6 + uHoleTime * 13.0) * 0.5 + 0.5);
          float lumaG = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(lumaG), uGlitchIntensity * 0.52);
          vec3 glitchCol = gCell > 0.945 ? vec3(0.08, 0.92, 0.98) : (gCell > 0.905 ? vec3(0.95, 0.12, 0.58) : vec3(0.05, 0.06, 0.08));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, glitchCol, scan * (0.28 + stripe * 0.35) * uGlitchIntensity);
        }
      `
      : '';

    const floorDetailExpr = holeUniforms ? 'if (uFloorDetail > 0.5) {' : '{';

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${biomeFragFns}`)
      .replace(
        '#include <fog_fragment>',
        `
        {
          ${floorDetailExpr}
            float bn = biomeFbm(vBiomeWorldPos.xz * 0.026);
            float bpatch = smoothstep(0.25, 0.75, bn);
            gl_FragColor.rgb *= mix(0.84, 1.13, bpatch);
          }
          ${holeFragLogic}
          ${glitchFragLogic}
          if (uAbyssMode > 0.01) {
            vec3 abyssAccum = vec3(0.0);
            for (int li = 0; li < 16; li++) {
              if (li >= uAbyssLightCount) break;
              vec4 lData = uAbyssLights[li];
              if (lData.w <= 0.001) continue;
              vec2 ld = vBiomeWorldPos.xz - lData.xy;
              float distSq = dot(ld, ld);
              float radSq = lData.z * lData.z;
              if (distSq < radSq) {
                float normD = sqrt(distSq) / max(0.01, lData.z);
                float falloff = pow(1.0 - normD, 1.85) * lData.w;
                abyssAccum += uAbyssLightColors[li] * falloff;
              }
            }
            abyssAccum = min(abyssAccum, vec3(0.85));
            vec3 litFloor = gl_FragColor.rgb * (vec3(0.11, 0.13, 0.18) + abyssAccum * 1.55) + abyssAccum * 0.025;
            litFloor = min(litFloor, vec3(0.56, 0.60, 0.70));
            gl_FragColor.rgb = mix(gl_FragColor.rgb, litFloor, uAbyssMode);
          }
        }
        #include <fog_fragment>
        `
      );
  };
}

function attachFractureShader(
  mat: THREE.MeshStandardMaterial | THREE.MeshToonMaterial,
  options: {
    instanced: boolean;
    bossFractureUniform?: { value: number };
    bossGlitchUniform?: { value: number };
    timeUniform: { value: number };
  }
): void {
  mat.customProgramCacheKey = () => (options.instanced ? 'fracture_instanced_v1' : 'fracture_boss_v1');
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFractureTime = options.timeUniform;
    shader.uniforms.uAbyssMode = abyssLightUniforms.uAbyssMode;
    shader.uniforms.uAbyssLightCount = abyssLightUniforms.uAbyssLightCount;
    shader.uniforms.uAbyssLights = abyssLightUniforms.uAbyssLights;
    shader.uniforms.uAbyssLightColors = abyssLightUniforms.uAbyssLightColors;
    if (options.bossFractureUniform) {
      shader.uniforms.uBossFracture = options.bossFractureUniform;
    }
    if (options.bossGlitchUniform) {
      shader.uniforms.uBossGlitch = options.bossGlitchUniform;
    }

    const vertHeader = options.instanced
      ? `uniform float uFractureTime;\nattribute float aFracture;\nattribute float aGlitch;\nvarying float vFracture;\nvarying float vGlitch;\nvarying vec3 vFracturePos;\nvarying vec3 vAbyssWorldPos;\n`
      : `uniform float uFractureTime;\nuniform float uBossFracture;\n${options.bossGlitchUniform ? 'uniform float uBossGlitch;\n' : ''}varying float vFracture;\nvarying float vGlitch;\nvarying vec3 vFracturePos;\nvarying vec3 vAbyssWorldPos;\n`;

    const glitchExpr = options.instanced
      ? 'aGlitch'
      : options.bossGlitchUniform
        ? 'uBossGlitch'
        : '0.0';

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${vertHeader}`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
  vFracture = ${options.instanced ? 'aFracture' : 'uBossFracture'};
  vGlitch = ${glitchExpr};
  vFracturePos = position;
  if (vGlitch > 0.5) {
    float gStep = floor(uFractureTime * 14.0);
    float sliceId = floor(position.y * 6.5 + fract(sin(gStep * 3.17) * 43758.5453) * 4.0);
    float sliceRand = fract(sin(sliceId * 19.7 + gStep * 13.3) * 43758.5453);
    float sliceRand2 = fract(sin(sliceId * 31.1 + gStep * 7.9) * 43758.5453);
    float activeSlice = step(0.32, sliceRand);
    float shiftAmt = (sliceRand - 0.5) * 0.72 * activeSlice;
    float shiftZ = (sliceRand2 - 0.5) * 0.42 * activeSlice;
    transformed.x += shiftAmt;
    transformed.z += shiftZ;
  }`
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        {
          vec4 abyssWp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            abyssWp = instanceMatrix * abyssWp;
          #endif
          abyssWp = modelMatrix * abyssWp;
          vAbyssWorldPos = abyssWp.xyz;
        }`
      );

    const fragFns = `
varying float vFracture;
varying float vGlitch;
varying vec3 vFracturePos;
varying vec3 vAbyssWorldPos;
uniform float uFractureTime;
uniform float uAbyssMode;
uniform int uAbyssLightCount;
uniform vec4 uAbyssLights[16];
uniform vec3 uAbyssLightColors[16];

float glitchHash(float n) {
  return fract(sin(n) * 43758.5453123);
}

float glassCutLine(vec3 p, vec3 n, float off, float width) {
  float d = abs(dot(p, normalize(n)) - off);
  return 1.0 - smoothstep(width * 0.35, width, d);
}

float glassCutRim(vec3 p, vec3 n, float off, float width) {
  float sd = dot(p, normalize(n)) - off;
  float edge = 1.0 - smoothstep(width, width + 0.032, abs(sd));
  return edge * step(0.0, sd);
}
`;

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${fragFns}`)
      .replace(
        '#include <fog_fragment>',
        `
        if (vGlitch > 0.5) {
          // Pure monochrome B&W glitch (ZERO colors): hard horizontal shifted slices + static blocks
          float tStep = floor(uFractureTime * 16.0);
          float rowBand = floor(vFracturePos.y * 12.0 + glitchHash(tStep * 2.3) * 5.0);
          float rowFine = floor(vFracturePos.y * 30.0 + glitchHash(tStep * 4.1) * 9.0);
          float bandSeed = glitchHash(rowBand * 17.1 + tStep * 11.3);
          float fineSeed = glitchHash(rowFine * 9.7 + tStep * 23.1);
          float sliceShift = (bandSeed - 0.5) * 5.2;
          float xCoord = (vFracturePos.x + vFracturePos.z * 0.75) + sliceShift;
          float blockFreq = mix(2.8, 11.0, bandSeed);
          float blockCell = glitchHash(floor(xCoord * blockFreq) * 13.7 + rowBand * 7.3 + tStep * 5.9);
          float barFlash = step(0.76, fineSeed);
          float bw = step(0.47, mix(blockCell, barFlash, 0.34));
          gl_FragColor.rgb = mix(vec3(0.02, 0.02, 0.024), vec3(0.98, 0.98, 0.985), bw);
        }

        if (vFracture > 0.14) {
          float dmg = clamp((vFracture - 0.14) / 0.86, 0.0, 1.0);
          float lw = mix(0.024, 0.072, dmg);
          float crack = 0.0;
          float rim = 0.0;

          if (dmg > 0.05) {
            vec3 n1 = vec3(0.78, 0.54, 0.31);
            crack = max(crack, glassCutLine(vFracturePos, n1, 0.04, lw));
            rim = max(rim, glassCutRim(vFracturePos, n1, 0.04, lw));
          }
          if (dmg > 0.22) {
            vec3 n2 = vec3(-0.62, 0.71, 0.33);
            crack = max(crack, glassCutLine(vFracturePos, n2, -0.11, lw * 0.96));
            rim = max(rim, glassCutRim(vFracturePos, n2, -0.11, lw * 0.96));
          }
          if (dmg > 0.38) {
            vec3 n3 = vec3(0.28, -0.84, 0.46);
            crack = max(crack, glassCutLine(vFracturePos, n3, 0.18, lw * 0.92));
            rim = max(rim, glassCutRim(vFracturePos, n3, 0.18, lw * 0.92));
          }
          if (dmg > 0.54) {
            vec3 n4 = vec3(-0.74, -0.22, 0.63);
            crack = max(crack, glassCutLine(vFracturePos, n4, -0.07, lw * 0.88));
            rim = max(rim, glassCutRim(vFracturePos, n4, -0.07, lw * 0.88));
          }
          if (dmg > 0.68) {
            vec3 n5 = vec3(0.42, 0.26, -0.87);
            crack = max(crack, glassCutLine(vFracturePos, n5, 0.16, lw * 0.82));
            rim = max(rim, glassCutRim(vFracturePos, n5, 0.16, lw * 0.82));
          }
          if (dmg > 0.80) {
            vec3 n6 = vec3(-0.35, 0.48, -0.80);
            crack = max(crack, glassCutLine(vFracturePos, n6, -0.22, lw * 0.78));
            vec3 n7 = vec3(0.88, -0.40, -0.25);
            crack = max(crack, glassCutLine(vFracturePos, n7, -0.14, lw * 0.76));
          }

          gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb + vec3(0.24), rim * (1.0 - crack) * 0.55);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.03, 0.03, 0.04), crack * 0.97);
        }
        if (uAbyssMode > 0.01) {
          vec3 abyssAccum = vec3(0.0);
          for (int li = 0; li < 16; li++) {
            if (li >= uAbyssLightCount) break;
            vec4 lData = uAbyssLights[li];
            if (lData.w <= 0.001) continue;
            vec2 ld = vAbyssWorldPos.xz - lData.xy;
            float distSq = dot(ld, ld);
            float radSq = lData.z * lData.z;
            if (distSq < radSq) {
              float normD = sqrt(distSq) / max(0.01, lData.z);
              float falloff = pow(1.0 - normD, 1.7) * lData.w;
              abyssAccum += uAbyssLightColors[li] * falloff;
            }
          }
          abyssAccum = min(abyssAccum, vec3(0.85));
          // Pitch-dark Abyss body illumination: softly clamped and never burns out the screen
          vec3 abyssLit = gl_FragColor.rgb * (vec3(0.24, 0.26, 0.35) + abyssAccum * 1.55) + abyssAccum * 0.03;
          abyssLit = min(abyssLit, vec3(0.66, 0.70, 0.80));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, abyssLit, uAbyssMode);
        }
        #include <fog_fragment>
        `
      );
  };
}

function opticalSpectrum(t: number): string {
  return `
    vec3 spectrumColor(float u) {
      vec3 violet = vec3(0.45, 0.14, 0.98);
      vec3 blue   = vec3(0.08, 0.58, 1.00);
      vec3 cyan   = vec3(0.04, 0.96, 0.88);
      vec3 green  = vec3(0.42, 0.98, 0.32);
      vec3 yellow = vec3(1.00, 0.92, 0.14);
      vec3 orange = vec3(1.00, 0.44, 0.06);
      vec3 red    = vec3(0.98, 0.10, 0.22);
      float x = fract(u) * 7.0;
      vec3 c = mix(violet, blue, smoothstep(0.0, 1.0, x));
      c = mix(c, cyan,   smoothstep(1.0, 2.0, x));
      c = mix(c, green,  smoothstep(2.0, 3.0, x));
      c = mix(c, yellow, smoothstep(3.0, 4.0, x));
      c = mix(c, orange, smoothstep(4.0, 5.0, x));
      c = mix(c, red,    smoothstep(5.0, 6.0, x));
      c = mix(c, violet, smoothstep(6.0, 7.0, x));
      return c;
    }
    // Reference t: ${t}
  `;
}

function createPrismaticBeamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uEnergyColor: { value: new THREE.Color(0xffffff) },
      uHasTint: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0);
        #endif
        #ifdef USE_INSTANCING
          vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        #endif
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;

      ${opticalSpectrum(0)}

      void main() {
        float isEnemy = step(vColor.r, 0.55);
        float isEcho = step(vColor.b, 0.6) * (1.0 - isEnemy);
        // True rounded elliptical cap scaled to beam width/length ratio (vColor.g) so huge lasers never clip flat
        float capLen = clamp(vColor.g, 0.04, 0.24);
        float startT = clamp(vUv.y / capLen, 0.0, 1.0);
        float endT = clamp((1.0 - vUv.y) / capLen, 0.0, 1.0);
        float capCurve = min(
          sqrt(max(0.0, 1.0 - pow(1.0 - startT, 2.0))),
          sqrt(max(0.0, 1.0 - pow(1.0 - endT, 2.0)))
        );
        float tipTaper = smoothstep(0.0, capLen * 0.42, vUv.y) * smoothstep(1.0, 1.0 - capLen * 0.42, vUv.y);
        float halfW = mix(0.08, 1.0, capCurve);
        float across = abs(vUv.x - 0.5) * 2.0 / max(0.08, halfW);

        float wave = 0.88 + 0.12 * sin(vUv.y * 34.0 - uTime * 28.0);
        float radialGlow = exp(-across * across * 3.1) * smoothstep(1.12, 0.72, across);
        float hotSpine = exp(-across * across * 38.0);
        float alpha = radialGlow * tipTaper;

        float fringeU = clamp((vUv.x - 0.5) * 1.12 + 0.5 + sin(vUv.y * 14.0 - uTime * 8.0) * 0.03, 0.0, 1.0);
        vec3 whiteEdge = mix(vec3(0.88, 0.92, 0.98), vec3(1.0), exp(-across * across * 6.0));
        vec3 tintedEdge = uEnergyColor * 1.12;
        vec3 baseBeam = mix(whiteEdge, tintedEdge, uHasTint);
        float contrastCushion = exp(-across * across * 2.1) * 0.34;
        vec3 playerCol = mix(baseBeam * wave, vec3(0.07, 0.08, 0.13), contrastCushion * (1.0 - radialGlow));
        playerCol = mix(playerCol, vec3(1.0, 0.995, 0.99), clamp(hotSpine * 1.15, 0.0, 1.0));
        // Vivid multicolor prismatic refraction fringes positioned where radialGlow is still bright
        float fringeBand = smoothstep(0.08, 0.52, across) * (1.0 - hotSpine);
        playerCol = mix(playerCol, spectrumColor(fringeU), (1.0 - uHasTint) * 0.62 * fringeBand);

        // Crystal transparent blue Echo beam
        vec3 echoCol = mix(vec3(0.18, 0.70, 0.98) * wave, vec3(0.84, 0.96, 1.0), clamp(hotSpine * 1.25 + 0.18, 0.0, 1.0));
        playerCol = mix(playerCol, echoCol, isEcho);

        float eWave = 0.82 + 0.18 * sin(vUv.y * 44.0 - uTime * 46.0);
        float eHelix = 0.5 + 0.5 * sin(vUv.y * 28.0 + across * 7.0 - uTime * 36.0);
        float eCore = exp(-across * across * 13.5);
        float eBody = exp(-across * across * 3.0);
        float eDarkEdge = smoothstep(0.62, 0.96, across) * smoothstep(1.12, 0.92, across);
        vec3 eOuter = mix(vec3(0.68, 0.02, 0.12), vec3(1.0, 0.34, 0.06), clamp(eBody * 0.85 + eHelix * 0.25, 0.0, 1.0));
        vec3 enemyCol = mix(eOuter * eWave, vec3(1.0, 0.98, 0.95), clamp(eCore * 1.35, 0.0, 1.0));
        enemyCol = mix(enemyCol, vec3(0.14, 0.01, 0.04), eDarkEdge * 0.72);
        float eAlpha = clamp((eBody * 1.15 + eDarkEdge * 0.55) * tipTaper, 0.0, 1.0);

        vec3 col = mix(playerCol, enemyCol, isEnemy);
        float playerAlpha = clamp(alpha * mix(0.97, 0.64, isEcho), 0.0, 1.0);
        float finalAlpha = mix(playerAlpha, eAlpha, isEnemy);
        gl_FragColor = vec4(col, finalAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createLanceTrailMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uEnergyColor: { value: new THREE.Color(0xffffff) },
      uHasTint: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING
          vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        #endif
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;

      void main() {
        // vUv.y = 0 at front (behind gem), 1 at rear tail tip
        float along = 1.0 - vUv.y;
        float halfW = mix(0.12, 1.0, pow(along, 0.65));
        float across = abs(vUv.x - 0.5) * 2.0 / max(0.08, halfW);
        float ribbon = exp(-across * across * 4.5) * smoothstep(1.0, 0.25, across);
        float fade = pow(along, 1.7) * smoothstep(0.0, 0.08, vUv.y);
        float shimmer = 0.88 + 0.12 * sin(vUv.y * 18.0 - uTime * 22.0);
        vec3 baseCol = mix(vec3(0.92, 0.95, 1.0), uEnergyColor, uHasTint);
        vec3 col = mix(baseCol, vec3(1.0), exp(-across * across * 16.0) * 0.65) * shimmer;
        float alpha = clamp(ribbon * fade * 0.52, 0.0, 0.56);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createCubeTrailMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uEnergyColor: { value: new THREE.Color(0xffffff) },
      uHasTint: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING
          vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        #endif
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;

      void main() {
        // Hard-edged brutalist geometric wake (flat matte facets + crisp #0E0E10 ink border, zero glossy glow)
        float along = 1.0 - vUv.y; // 1.0 near projectile, 0.0 at tail
        float across = abs(vUv.x - 0.5) * 2.0; // 0.0 center, 1.0 edge

        // Stepped angular wedge silhouette tapering toward the tail
        float halfWidth = mix(0.14, 0.76, along);
        float outside = step(halfWidth, across);
        if (outside > 0.5 || along < 0.06) discard;

        // Crisp ink frame along the lateral edges and tail tip
        float inkBorder = step(halfWidth - 0.14, across) + step(along, 0.16);
        // Subtle geometric drafting dashes down the wake spine
        float dashBand = step(0.42, fract(along * 4.5));
        float innerCore = step(across, halfWidth * 0.38) * step(0.22, along) * dashBand;

        vec3 inkCol = vec3(0.055, 0.055, 0.063); // #0E0E10
        vec3 bodySlate = mix(vec3(0.76, 0.77, 0.79), uEnergyColor * 0.88, uHasTint * 0.65);
        vec3 coreTone = mix(vec3(0.26, 0.28, 0.31), uEnergyColor * 0.55, uHasTint * 0.55);

        vec3 col = mix(bodySlate, coreTone, innerCore * 0.85);
        col = mix(col, inkCol, clamp(inkBorder, 0.0, 1.0));

        float alpha = mix(0.84, 0.92, clamp(inkBorder, 0.0, 1.0)) * smoothstep(0.06, 0.30, along);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createLuminousOrbMaterial(
  defaultOuterHex = 0xbae6fd,
  forcedTint = false
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uEnergyColor: { value: new THREE.Color(defaultOuterHex) },
      uHasTint: { value: forcedTint ? 1 : 0 },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        #ifdef USE_INSTANCING
          vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          vec3 n = normalize(mat3(instanceMatrix) * normal);
        #else
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vec3 n = normal;
        #endif
        vNormal = normalize(normalMatrix * n);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;

      ${opticalSpectrum(0)}

      void main() {
        float ndotv = clamp(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0, 1.0);
        // Subtle animated energy wisp perturbation so the silhouette feels gaseous, never hard-spherical
        float wisp =
          sin(vLocalPos.x * 7.5 + uTime * 5.2) *
          cos(vLocalPos.y * 8.2 - uTime * 4.4) *
          sin(vLocalPos.z * 7.0 + uTime * 3.8);
        float softN = clamp(ndotv + wisp * 0.065 * (1.0 - ndotv), 0.0, 1.0);
        float pulse = 0.94 + 0.06 * sin(uTime * 8.0);
        float core = pow(softN, 2.75);
        float mid = pow(softN, 1.45);
        // Smooth radial falloff all the way to alpha = 0.0 at the outer rim
        float edgeFade = smoothstep(0.02, 0.88, pow(softN, 1.55));
        // Vivid multicolor prismatic refraction corona around the luminous pylon core
        float prismT = fract(atan(vLocalPos.z, vLocalPos.x) / 6.28318 + vLocalPos.y * 0.35 + uTime * 0.25);
        vec3 prismRim = mix(vec3(0.84, 0.93, 1.0), spectrumColor(prismT), 0.70 * (1.0 - core));
        vec3 outerCol = mix(prismRim, uEnergyColor * 1.22, uHasTint);
        vec3 col = mix(outerCol, vec3(1.0), core) * pulse;
        float alpha = clamp(edgeFade * (0.18 + mid * 0.82), 0.0, 0.96);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createEnemyEnergyOrbMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        #ifdef USE_INSTANCING
          vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          vec3 n = normalize(mat3(instanceMatrix) * normal);
        #else
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vec3 n = normal;
        #endif
        vNormal = normalize(normalMatrix * n);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      uniform float uTime;

      void main() {
        float ndotv = clamp(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0, 1.0);
        // Subtle swirling plasma turbulence so the orb reads as pure hostile energy
        float wisp =
          sin(vLocalPos.x * 8.5 + uTime * 6.0) *
          cos(vLocalPos.y * 8.0 - uTime * 5.2) *
          sin(vLocalPos.z * 7.8 + uTime * 4.6);
        float softN = clamp(ndotv + wisp * 0.06 * (1.0 - ndotv), 0.0, 1.0);
        float pulse = 0.94 + 0.06 * sin(uTime * 9.5);

        float core = pow(softN, 3.1);
        float mid = pow(softN, 1.6);
        // Extra-soft radial translucent gradient fading gracefully to zero on the perimeter
        float edgeFade = smoothstep(0.01, 0.94, pow(softN, 1.85));

        vec3 outerCrimson = vec3(0.74, 0.12, 0.36);
        vec3 vividRose = vec3(1.0, 0.34, 0.46);
        vec3 hotCore = vec3(1.0, 0.96, 0.97);

        vec3 col = mix(outerCrimson, vividRose, smoothstep(0.14, 0.72, mid));
        col = mix(col, hotCore, core) * pulse;
        float alpha = clamp(edgeFade * (0.10 + mid * 0.84), 0.0, 0.90);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createScytheSlashMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSlashColor: { value: new THREE.Color(0x09090b) },
      uAccentColor: { value: new THREE.Color(0xe0f2fe) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(0.5, 1.0, 1.0);
        #endif
        #ifdef USE_INSTANCING
          vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        #endif
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      uniform float uTime;
      uniform vec3 uSlashColor;
      uniform vec3 uAccentColor;

      void main() {
        // Map plane UV into local XZ (+X right, +Z forward)
        vec2 p = vec2(vUv.x - 0.5, 0.5 - vUv.y) * 2.0;
        float r = length(p);
        if (r > 1.0 || r < 0.08) discard;

        float prog = clamp(vColor.r, 0.0, 1.0);
        float dir = vColor.g > 0.5 ? 1.0 : -1.0;
        float boost = max(0.8, vColor.b);

        // Angle around +Z forward axis, flipped by sweep direction
        float ang = atan(p.x, p.y) * dir;

        // Rapid sweeping crescent slash arc whipping out of the Tesseract
        float ease = 1.0 - pow(1.0 - prog, 2.35);
        float headAng = mix(-1.42, 1.48, ease);
        float tailAng = mix(-1.62, 1.02, pow(prog, 1.55));
        float span = max(0.22, headAng - tailAng);

        if (ang < tailAng || ang > headAng) discard;

        // arcT = 0 at fading tail, 1 at razor leading tip
        float arcT = clamp((ang - tailAng) / span, 0.0, 1.0);
        float tipTaper = sin(pow(arcT, 0.72) * 3.14159265);

        // Expanding crescent radius emerging outward from the Tesseract core
        float rCenter = mix(0.36, 0.78, ease) + (arcT - 0.5) * 0.07;
        float halfThick = mix(0.025, 0.175, tipTaper) * (1.0 - prog * 0.34);
        float dist = abs(r - rCenter);
        float band = smoothstep(halfThick, halfThick * 0.12, dist);

        // Sharp inner dimensional slash streaks
        float streak = 0.84 + 0.16 * sin(r * 42.0 - prog * 24.0 + ang * 3.0);
        // Subtle hairline crystalline glint on the outer razor lip so dark slashes stay crisp in Abyss
        float outerLip = exp(-pow((r - (rCenter + halfThick * 0.42)) * 24.0, 2.0)) * smoothstep(0.42, 1.0, arcT);

        float tailFade = pow(arcT, 1.28) * smoothstep(1.0, 0.88, arcT * 0.96);
        float lifeFade = smoothstep(0.0, 0.10, prog) * smoothstep(1.0, 0.54, prog);

        vec3 col = mix(uSlashColor * streak, uAccentColor, outerLip * 0.34);
        float alpha = clamp((band * tailFade * 0.94 + outerLip * 0.24) * lifeFade * boost, 0.0, 0.95);
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createWhipSlashMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uEnergyColor: { value: new THREE.Color(0xec4899) },
        uHasTint: { value: 0 },
      },
    ]),
    fog: true,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(0.5, 1.0, 0.0);
        #endif
        #ifdef USE_INSTANCING
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        #endif
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec2 vUv;
      varying vec3 vColor;
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;

      ${opticalSpectrum(0)}

      void main() {
        // After rotateX(-PI/2), vUv.y = 1 is origin (back), vUv.y = 0 is tip (forward +Z)
        float along = 1.0 - vUv.y;
        float prog = clamp(vColor.r, 0.0, 1.0);
        float signDir = vColor.g > 0.5 ? 1.0 : -1.0;
        float isEcho = step(0.25, vColor.b) * step(vColor.b, 0.75);
        float isBlood = step(0.75, vColor.b);

        // Explosive supersonic extension across the lash reach
        float maxTip = 0.92;
        float crackFront = min(maxTip, smoothstep(0.0, 0.64, prog) * maxTip);
        if (along > crackFront + 0.11) discard;
        float t = clamp(along / maxTip, 0.0, 1.0);

        // Sharp supersonic traveling bends down the lash
        float env = smoothstep(0.0, 0.22, t) * (1.0 - 0.42 * t);
        float wave = 0.23 * sin(11.5 * t - 8.5 * prog) + 0.067 * sin(19.0 * t - 13.0 * prog);
        float centerX = 0.5 + signDir * env * wave;
        float signedDist = vUv.x - centerX;
        float perpDist = abs(signedDist);
        float aa = max(0.0022, fwidth(perpDist) * 1.35);

        // Razor-filament optical plasma lash + cel-shaded ink silhouette + wide chromatic shock wake
        float baseRamp = smoothstep(0.0, 0.055, t);
        float tipTaper = pow(max(0.0, 1.0 - t * 0.86), 1.05);
        float profile = baseRamp * tipTaper;
        float tensionThin = 1.0 - prog * 0.22;
        float coreW = max(aa * 1.2, 0.030 * profile * tensionThin);
        float haloW = max(aa * 2.4, 0.068 * profile * tensionThin);
        float inkW = haloW + 0.017 * profile;

        float bodyMask = smoothstep(crackFront + 0.022, crackFront - 0.045, along);
        float core = smoothstep(coreW + aa, coreW * 0.10, perpDist) * bodyMask;
        float halo = smoothstep(haloW + aa, coreW * 0.40, perpDist) * bodyMask;
        float inkBorder = smoothstep(inkW + aa, haloW * 0.82, perpDist) * (1.0 - halo * 0.85) * bodyMask;

        // Surging shock-rings traveling along the taut whip spine
        float travelShock = exp(-abs(fract(t * 7.0 - prog * 4.5) - 0.5) * 13.0) * halo;

        // Wide dimensional cut-wake crescent & spectral shear lines trailing behind the snap
        float behindSide = step(0.0, -signedDist * signDir);
        float smearW = 0.165 * profile * (0.50 + 0.50 * prog);
        float smear = behindSide * smoothstep(smearW, 0.0, perpDist) * 0.46 * bodyMask * smoothstep(0.03, 0.34, prog);
        float shearStreak = behindSide * pow(0.5 + 0.5 * sin(perpDist * 95.0 - prog * 18.0 + t * 22.0), 4.0) * smear * 1.4;

        // Intense supersonic starburst cross & shock halo at the cracking whip apex
        float tipDx = (vUv.x - centerX) * 2.1;
        float tipDy = (along - crackFront) * 4.5;
        float tipR = length(vec2(tipDx, tipDy));
        float snapWindow = smoothstep(0.10, 0.30, prog) * smoothstep(0.92, 0.36, prog);
        float tipCore = exp(-tipR * tipR * 36.0) * snapWindow * 1.45;
        float tipSlash = (exp(-abs(tipDx) * 16.0 - abs(tipDy) * 3.4) + exp(-abs(tipDy) * 18.0 - abs(tipDx) * 3.8)) * snapWindow * 0.95;
        float tipRing = exp(-abs(tipR - 0.18 * snapWindow) * 32.0) * snapWindow * 0.72;

        float edgeGuard = smoothstep(0.99, 0.90, along) * smoothstep(0.0, 0.022, along);
        float lifeFade = smoothstep(1.0, 0.40, prog) * smoothstep(0.0, 0.025, prog);

        float prismU = fract(t * 1.85 + signedDist * 3.6 - prog * 1.1);
        vec3 prismHalo = spectrumColor(prismU) * 1.42;
        vec3 baseHalo = mix(prismHalo, uEnergyColor * 1.45, uHasTint * 0.55);
        vec3 finalHalo = mix(baseHalo, mix(vec3(1.0, 0.14, 0.28), vec3(1.0, 0.55, 0.12), fract(t * 3.0)) * 1.45, isBlood);
        finalHalo = mix(finalHalo, vec3(0.24, 0.84, 1.0) * 1.32, isEcho);
        vec3 inkCol = mix(vec3(0.045, 0.048, 0.065), vec3(0.24, 0.02, 0.08), isBlood);
        inkCol = mix(inkCol, vec3(0.08, 0.28, 0.52), isEcho);

        vec3 col = mix(inkCol, finalHalo, clamp(halo * 1.2 + smear * 1.4 + shearStreak + tipRing * 1.2, 0.0, 1.0));
        vec3 coreTarget = mix(vec3(1.0, 0.995, 0.96) * 1.45, vec3(0.78, 0.96, 1.0) * 1.32, isEcho);
        col = mix(col, coreTarget, clamp(core * 1.05 + travelShock * 0.65 + tipCore * 1.35 + tipSlash * 0.95, 0.0, 1.0));

        float echoOpacity = mix(1.0, 0.58, isEcho);
        float alpha = clamp((inkBorder * 0.86 + smear + shearStreak + halo * 0.90 + core * 0.99 + tipCore + tipSlash + tipRing) * lifeFade * edgeGuard * echoOpacity, 0.0, 0.98);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }
    `,
  });
}

const scarPathGLSL = `
  float glassScarPath(float t, float seed, float side) {
    float u = t * 7.;
    float k = floor(u);
    float a = fract(sin(k*15.3+seed)*431.13);
    float b = fract(sin((k+1.)*15.3+seed)*431.13);
    return side * (mix(a,b,fract(u))-0.5)*0.084;
  }
`;

function createWhipScarGroundMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uEnergyColor: { value: new THREE.Color(0xffffff) },
        uHasTint: { value: 0 },
      },
    ]),
    fog: true,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    side: THREE.DoubleSide,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0, 1.0, 0.0);
        #endif
        #ifdef USE_INSTANCING
          vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
        #endif
        vWorldPos = worldPos.xyz;
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec3 vWorldPos;
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;

      ${scarPathGLSL}
      ${opticalSpectrum(0)}
      float scarHash(float n) {
        return fract(sin(n) * 43758.5453123);
      }

      float scarNoise(float x) {
        float i = floor(x);
        float f = fract(x);
        float u = f * f * (3.0 - 2.0 * f);
        return mix(scarHash(i), scarHash(i + 1.0), u);
      }

      void main() {
        float along = 1.0 - vUv.y;
        float lifeRatio = clamp(vColor.r, 0.0, 1.0);
        float front = fract(vColor.b) * 2.0;
        float opening = 1.0 - smoothstep(front - 0.08, front, along);
        float signDir = vColor.g > 0.5 ? 1.0 : -1.0;
        float seed = floor(vColor.b) * 0.237;

        float t = clamp(along / 0.92, 0.0, 1.0);
        float jagMicro = (scarNoise(along * 18.0 + seed * 3.1) - 0.5) * 0.018;
        float centerX = 0.5 + glassScarPath(t, seed, signDir) + jagMicro;
        float signedX = vUv.x - centerX;
        float dist = abs(signedX);

        float baseRamp = smoothstep(0.0, 0.075, along);
        float fineTip = pow(max(0.0, 1.0 - along), 1.05);
        float profile = baseRamp * fineTip;
        float openEnv = opening * smoothstep(0.0, 0.22, lifeRatio) * (1.0 - smoothstep(0.92, 1.0, lifeRatio));
        if (openEnv * profile < 0.004) discard;

        // Parallax canyon projection using screen-space derivatives
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 dPdx = dFdx(vWorldPos);
        vec3 dPdy = dFdy(vWorldPos);
        vec3 acrossVec = dPdx * dFdx(vUv.x) + dPdy * dFdy(vUv.x);
        float acrossLen = length(acrossVec);
        vec3 acrossDir = acrossLen > 1e-5 ? acrossVec / acrossLen : vec3(1.0, 0.0, 0.0);
        float viewParallax = clamp(dot(V, acrossDir) / max(0.32, abs(V.y)), -1.1, 1.1);

        // Deep jagged canyon profile + fractured basalt lips
        float edgeJag = (scarNoise(along * 26.0 + seed * 5.7 + step(0.0, signedX) * 9.3) - 0.5) * 0.022;
        float chasmW = max(0.002, (0.072 + edgeJag) * profile);
        float lipW = chasmW + 0.028 * profile;
        float glowW = lipW + 0.105 * profile;

        float chasmMask = 1.0 - smoothstep(chasmW * 0.84, chasmW + 0.006, dist);
        float sxL1 = signedX - viewParallax * 0.026 * profile;
        float sxL2 = signedX - viewParallax * 0.056 * profile;
        float sxCore = signedX - viewParallax * 0.082 * profile;

        float strata1 = (1.0 - smoothstep(chasmW * 0.62, chasmW * 0.84, abs(sxL1))) * chasmMask;
        float strata2 = (1.0 - smoothstep(chasmW * 0.34, chasmW * 0.56, abs(sxL2))) * chasmMask;
        float coreNorm = abs(sxCore) / max(0.01, chasmW);
        float deepCore = exp(-coreNorm * coreNorm * 8.5) * chasmMask;
        float hotSeam = exp(-coreNorm * coreNorm * 28.0) * chasmMask;

        float outerLip = (1.0 - smoothstep(lipW * 0.82, lipW + 0.008, dist)) * (1.0 - chasmMask * 0.90);
        float innerCliffRim = (1.0 - smoothstep(0.002, 0.011, abs(dist - chasmW))) * profile;
        float glowBleed = exp(-dist * dist / max(0.0008, glowW * glowW * 0.28)) * 0.44 * profile;

        // Sharp oblique crystalline side fractures splitting from both lips
        float branchCoord = along * 22.0 - dist * 24.0;
        float branchSeed = floor(branchCoord) + seed * 3.0 + step(0.0, signedX) * 7.1;
        float branchBand = 1.0 - abs(fract(branchCoord) - 0.5) * 2.0;
        float branchKeep = step(0.46, scarHash(branchSeed));
        float sideCrack = smoothstep(0.74, 0.93, branchBand) * branchKeep * smoothstep(lipW * 2.8, chasmW * 0.65, dist) * (1.0 - chasmMask * 0.85) * profile;

        // Leading carving spark right where the whip cuts open the floor
        float frontGlow = exp(-abs(along - front * 0.5) * 18.0) * smoothstep(0.0, 0.08, 1.0 - front * 0.5) * exp(-dist * 18.0);
        float surge = pow(0.5 + 0.5 * sin(uTime * 10.5 - along * 22.0 + seed), 2.5);
        float edgeGuard = smoothstep(0.985, 0.88, along) * smoothstep(0.0, 0.032, along);

        vec3 inkBlack = vec3(0.038, 0.040, 0.052);
        vec3 wallUpper = vec3(0.11, 0.12, 0.16);
        vec3 wallAbyss = vec3(0.015, 0.016, 0.028);
        vec3 prismCol = spectrumColor(fract(along * 1.55 - uTime * 0.72 + sxCore * 3.2)) * 1.42;
        vec3 seamTint = mix(prismCol, mix(prismCol, uEnergyColor * 1.38, 0.56), uHasTint);

        float wallLit = smoothstep(-0.025, 0.025, signedX * sign(viewParallax + 0.001));
        vec3 canyonCol = mix(wallUpper * 0.72, wallUpper * 1.28, wallLit);
        canyonCol = mix(canyonCol, vec3(0.052, 0.055, 0.082), strata1);
        canyonCol = mix(canyonCol, wallAbyss, strata2);
        canyonCol += seamTint * (strata1 * 0.24 + strata2 * 0.48) * (0.72 + 0.34 * surge);
        canyonCol = mix(canyonCol, seamTint * (1.55 + surge * 0.5), clamp(deepCore * 0.94, 0.0, 1.0));
        canyonCol = mix(canyonCol, vec3(1.0, 0.995, 0.96) * 1.45, clamp(hotSeam * 0.9 + frontGlow * 0.85, 0.0, 1.0));

        vec3 col = mix(seamTint, inkBlack, clamp(outerLip * 0.94, 0.0, 1.0));
        col = mix(col, canyonCol, clamp(chasmMask, 0.0, 1.0));
        col = mix(col, mix(inkBlack, seamTint * 1.22, 0.32 + 0.35 * surge), sideCrack * 0.92);
        col = mix(col, inkBlack, clamp(innerCliffRim * 0.75, 0.0, 1.0));
        col += seamTint * (glowBleed * 0.65 + frontGlow * 0.62);

        float alpha = clamp((chasmMask * 0.98 + outerLip * 0.90 + innerCliffRim * 0.82 + sideCrack * 0.80 + glowBleed * 0.62 + frontGlow * 0.88) * openEnv * edgeGuard, 0.0, 0.98);
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }
    `,
  });
}

function createWhipLightStreamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uEnergyColor: { value: new THREE.Color(0xffffff) },
        uHasTint: { value: 0 },
      },
    ]),
    fog: true,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      varying vec3 vColor;
      ${scarPathGLSL}
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0, 1.0, 0.0);
        #endif
        float along = uv.x;
        float signDir = vColor.g > 0.5 ? 1.0 : -1.0;
        // Follow the EXACT same synchronized taut whip centerline as the ground slash
        float t = clamp(along / 0.92, 0.0, 1.0);
        float waveX = glassScarPath(t,floor(vColor.b)*0.237,signDir);
        vec3 pos = position;
        pos.x += waveX;
        float heightProfile = smoothstep(0.0, 0.09, along) * pow(max(0.0, 1.0 - along), 0.55);
        pos.y *= heightProfile;
        #ifdef USE_INSTANCING
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(pos, 1.0);
        #else
          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        #endif
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec2 vUv;
      varying vec3 vColor;
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;

      ${opticalSpectrum(0)}

      float rayHash(float n) {
        return fract(sin(n) * 43758.5453123);
      }

      float rayNoise(float x) {
        float i = floor(x);
        float f = fract(x);
        return mix(rayHash(i), rayHash(i + 1.0), f * f * (3.0 - 2.0 * f));
      }

      void main() {
        float along = clamp(vUv.x, 0.0, 1.0);
        float h = clamp(vUv.y, 0.0, 1.0);
        float lifeRatio = clamp(vColor.r, 0.0, 1.0);
        float front = fract(vColor.b) * 2.0;
        float opening = 1.0 - smoothstep(front - 0.07, front, along);

        float jagBase = 0.015 + 0.045 * rayNoise(along * 32.0);
        if (h < jagBase * 0.5) discard;
        float hNorm = clamp((h - jagBase * 0.5) / max(0.01, 1.0 - jagBase * 0.5), 0.0, 1.0);

        // Tall roaring Bifrost aurora light pillars surging upward out of the whip tear
        float shaftA = 0.5 + 0.5 * sin(along * 48.0 + rayNoise(along * 14.0) * 2.8 - uTime * 1.4);
        float shaftB = 0.5 + 0.5 * sin(along * 112.0 - uTime * 2.6);
        float shafts = pow(clamp(shaftA * 0.62 + shaftB * 0.52, 0.0, 1.0), 1.35);

        float crackBlaze = exp(-hNorm * 6.0) * 1.35;
        float streamBody = pow(1.0 - hNorm, 1.45) * (0.38 + shafts * 0.85);

        float moteX = sin(along * 94.0 + uTime * 1.8);
        float moteY = sin((hNorm * 6.2 - uTime * 3.6) * 3.14159);
        float motes = smoothstep(0.80, 0.96, moteX * moteY) * pow(1.0 - hNorm, 0.72) * 0.88;

        float endFade = smoothstep(0.0, 0.055, along) * smoothstep(1.0, 0.84, along);
        float lifeFade = smoothstep(0.0, 0.24, lifeRatio) * (1.0 - smoothstep(0.94, 1.0, lifeRatio));

        vec3 prismHue = spectrumColor(fract(along * 1.5 - hNorm * 0.65 - uTime * 0.55)) * 1.35;
        vec3 rayTint = mix(prismHue, mix(prismHue, uEnergyColor * 1.35, 0.45), uHasTint);
        vec3 col = mix(rayTint, vec3(1.0, 0.995, 0.97) * 1.35, clamp(crackBlaze + motes * 0.85, 0.0, 1.0));
        float alpha = clamp((crackBlaze * 0.82 + streamBody * 0.58 + motes * 0.62) * opening * endFade * lifeFade, 0.0, 0.92);
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }
    `,
  });
}

function createPendulumBreachGroundMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uEnergyColor: { value: new THREE.Color(0xffffff) },
        uHasTint: { value: 0 },
      },
    ]),
    fog: true,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    side: THREE.DoubleSide,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0, 1.0, 0.0);
        #endif
        #ifdef USE_INSTANCING
          vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
        #endif
        vWorldPos = worldPos.xyz;
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec3 vWorldPos;
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;

      float pbHash(float n) {
        return fract(sin(n) * 43758.5453123);
      }

      float pbNoise(float x) {
        float i = floor(x);
        float f = fract(x);
        float u = f * f * (3.0 - 2.0 * f);
        return mix(pbHash(i), pbHash(i + 1.0), u);
      }

      void main() {
        float along = 1.0 - vUv.y;
        float carveT = clamp(vColor.r, 0.0, 1.0);
        float openAmt = clamp(vColor.g, 0.0, 1.0);
        float isUlt = vColor.b > 0.5 ? 1.0 : 0.0;

        float cutReveal = smoothstep(carveT + 0.04, carveT - 0.04, along);
        float tipEnvelope = smoothstep(0.0, 0.048, along) * smoothstep(1.0, 0.942, along);
        if (cutReveal * tipEnvelope < 0.005) discard;

        float jag = (pbNoise(along * 11.0 + isUlt * 7.3) - 0.5) * 0.056 + (pbNoise(along * 26.0 + 3.1) - 0.5) * 0.022;
        float signedX = vUv.x - (0.5 + jag);
        float dist = abs(signedX);
        float edgeJag = (pbNoise(along * 19.0 + step(0.0, signedX) * 11.4) - 0.5) * 0.036;

        // Parallax canyon wall offset along screen-space view projection
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 dPdx = dFdx(vWorldPos);
        vec3 dPdy = dFdy(vWorldPos);
        vec3 acrossVec = dPdx * dFdx(vUv.x) + dPdy * dFdy(vUv.x);
        float acrossLen = length(acrossVec);
        vec3 acrossDir = acrossLen > 1e-5 ? acrossVec / acrossLen : vec3(1.0, 0.0, 0.0);
        float viewParallax = clamp(dot(V, acrossDir) / max(0.32, abs(V.y)), -1.15, 1.15);

        float belly = pow(sin(along * 3.14159265), 0.65);
        float voidHalfW = max(0.004, (mix(0.022, isUlt > 0.5 ? 0.27 : 0.185, openAmt) + edgeJag * openAmt) * belly);
        float lipHalfW = voidHalfW + (0.042 + openAmt * (isUlt > 0.5 ? 0.068 : 0.044)) * belly;
        float inkBorderW = lipHalfW + (0.022 + openAmt * 0.020) * belly;

        // Recessed obsidian canyon strata
        float chasmMask = 1.0 - smoothstep(voidHalfW * 0.86, voidHalfW + 0.008, dist);
        float sxL1 = signedX - viewParallax * 0.048 * openAmt * belly;
        float sxL2 = signedX - viewParallax * 0.105 * openAmt * belly;
        float sxCore = signedX - viewParallax * 0.155 * openAmt * belly;
        float strata1 = (1.0 - smoothstep(voidHalfW * 0.66, voidHalfW * 0.88, abs(sxL1))) * chasmMask;
        float strata2 = (1.0 - smoothstep(voidHalfW * 0.36, voidHalfW * 0.60, abs(sxL2))) * chasmMask;

        float coreNorm = abs(sxCore) / max(0.015, voidHalfW);
        float abyssCore = exp(-coreNorm * coreNorm * 8.0) * chasmMask * openAmt;
        float hotSeam = exp(-coreNorm * coreNorm * 28.0) * chasmMask * openAmt;

        float headDist = abs(along - carveT);
        float headMask = smoothstep(0.095, 0.0, headDist) * (1.0 - smoothstep(0.95, 1.0, carveT));
        float headSlash = exp(-dist * 14.0) * headMask;

        float lipMask = smoothstep(lipHalfW, max(0.002, voidHalfW * 0.82), dist) * (1.0 - chasmMask * 0.88);
        float inkEdge = smoothstep(inkBorderW, lipHalfW * 0.88, dist) * (1.0 - lipMask * 0.72) * (1.0 - chasmMask);

        float branchPhase = along * 30.0 - dist * 16.0;
        float branchNoise = pbNoise(floor(branchPhase) * 1.7 + step(0.0, signedX) * 13.7);
        float branchLine = smoothstep(0.22, 0.03, abs(fract(branchPhase) - 0.5)) * step(0.50, branchNoise);
        float branchReach = smoothstep(inkBorderW + 0.16 * belly * openAmt, voidHalfW * 0.72, dist);
        float sideCracks = branchLine * branchReach * (0.45 + 0.55 * openAmt);

        float innerArcOffset = (pbNoise(along * 11.0 - uTime * 2.5) - 0.5) * voidHalfW * 0.62;
        float innerArc = smoothstep(0.022, 0.003, abs(sxCore - innerArcOffset)) * strata1 * openAmt;
        float surge = 0.78 + 0.30 * sin(uTime * 9.5 - along * 20.0);

        vec3 inkCol = vec3(0.036, 0.038, 0.048);
        vec3 wallUpper = isUlt > 0.5 ? vec3(0.16, 0.12, 0.08) : vec3(0.11, 0.12, 0.16);
        vec3 wallMid = isUlt > 0.5 ? vec3(0.075, 0.05, 0.038) : vec3(0.048, 0.052, 0.082);
        vec3 wallAbyss = vec3(0.010, 0.011, 0.022);
        vec3 baseGlow = isUlt > 0.5 ? vec3(1.0, 0.78, 0.24) : vec3(0.32, 0.88, 1.0);
        vec3 rimTint = mix(baseGlow, mix(baseGlow, uEnergyColor, 0.58), uHasTint);

        float wallLit = smoothstep(-0.035, 0.035, signedX * sign(viewParallax + 0.001));
        vec3 canyonCol = mix(wallUpper * 0.72, wallUpper * 1.28, wallLit);
        canyonCol = mix(canyonCol, wallMid, strata1);
        canyonCol = mix(canyonCol, wallAbyss, strata2);
        canyonCol += rimTint * (strata1 * 0.24 + strata2 * 0.48) * surge;
        canyonCol = mix(canyonCol, rimTint * (1.42 * surge), clamp(abyssCore * 0.90, 0.0, 1.0));
        canyonCol = mix(canyonCol, vec3(1.0, 0.985, 0.92), clamp(hotSeam * 0.92 + innerArc * 0.95, 0.0, 1.0));

        vec3 col = mix(canyonCol, inkCol, clamp(inkEdge + sideCracks * 0.72, 0.0, 1.0));
        col = mix(col, rimTint * 1.25, clamp(lipMask * 0.82 + headSlash * 1.25 + sideCracks * 0.48, 0.0, 1.0));
        col += vec3(1.0, 0.99, 0.95) * (headSlash * 1.0 + lipMask * 0.28) * surge;

        float visFade = mix(0.38, 1.0, openAmt);
        float alpha = clamp((chasmMask * 0.97 + lipMask * 0.92 + inkEdge * 0.84 + headSlash * 0.98 + sideCracks * 0.78) * cutReveal * tipEnvelope * visFade, 0.0, 0.99);
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Vitrified Prismatic Glass Scar & Asymmetric Ink Ground Fractures for Prism Array:
 * Zero blurry dark circular stain — crisp obsidian octagram center scar, jagged #0E0E10 glass cuts,
 * bright stone/glass lips, and cooling prismatic seam dispersion fading over 4.0s.
 */
function createPrismScorchMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uEnergyColor: { value: new THREE.Color(0xffffff) },
        uHasTint: { value: 0 },
      },
    ]),
    fog: true,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    side: THREE.DoubleSide,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0, 0.0, 0.25);
        #endif
        #ifdef USE_INSTANCING
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        #endif
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec2 vUv;
      varying vec3 vColor;
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;

      float psHash(float n) {
        return fract(sin(n) * 43758.5453123);
      }

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        if (abs(p.x) > 0.99 || abs(p.y) > 0.99) discard;

        float lifeFade = clamp(vColor.r, 0.0, 1.0);
        float seed = fract(vColor.b * 3.7) * 47.3 + 1.9;

        // Imperfect circle with gentle organic wobble (assombri léger)
        float r = length(p);
        float ang = atan(p.y, p.x);

        // Low-frequency harmonic deformation for a natural, slightly imperfect outline
        float wobble = sin(ang * 3.0 + seed * 2.4) * 0.048
                     + cos(ang * 5.0 - seed * 1.7) * 0.032
                     + sin(ang * 2.0 + seed * 4.1) * 0.024;
        float radius = 0.68 + wobble;

        // Soft darkened shadow falloff from center outward
        float darkMask = smoothstep(radius, radius - 0.36, r);
        if (darkMask <= 0.001) discard;

        // Subtle dark ground tint (assombri léger) without burn marks, fractures, or octagram
        vec3 darkTone = vec3(0.042, 0.045, 0.055);
        float alpha = clamp(darkMask * 0.30 * lifeFade, 0.0, 0.40);

        gl_FragColor = vec4(darkTone, alpha);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Concentric Holographic Ground Reticle for Prism Energy Aspiration (Phase 1)
 */
function createVortexGlassHoleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0, 1.0, 1.0);
        #endif
        #ifdef USE_INSTANCING
          vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        #endif
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      uniform float uTime;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float collapseProg = clamp(vColor.r, 0.0, 1.0); // 0 -> 1 over 1.5s
        float fade = 1.0 - collapseProg;

        if (r > 1.0) discard;

        float theta = atan(p.y, p.x);

        // Abyssal black center void (devouring sink)
        float voidRadius = 0.42 * fade;
        float voidMask = 1.0 - smoothstep(voidRadius * 0.85, voidRadius, r);

        // Glass refractive rim with prismatic dispersion
        float rimRadius = 0.72 * fade;
        float rimMask = smoothstep(voidRadius, rimRadius, r) * (1.0 - smoothstep(rimRadius, 0.98, r));

        // Inward logarithmic spiral suction accretion rays
        float spiral = sin(theta * 8.0 - log(max(0.01, r)) * 14.0 - uTime * 12.0);
        float spiralMask = pow(0.5 + 0.5 * spiral, 2.5);

        // Glass rainbow chromatic aberration on the rim
        vec3 glassRim = mix(vec3(0.15, 0.45, 0.85), vec3(0.85, 0.35, 1.0), 0.5 + 0.5 * sin(r * 18.0 - uTime * 3.0));
        glassRim += spiralMask * vec3(0.35, 0.75, 1.0) * 0.6;

        vec3 voidCol = vec3(0.02, 0.02, 0.03); // Obsidian abyss
        vec3 finalCol = mix(glassRim, voidCol, voidMask);

        float alpha = (voidMask * 0.98 + rimMask * 0.82) * fade;
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
  });
}

function createPendulumBreachSlashMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uEnergyColor: { value: new THREE.Color(0xffffff) },
      uHasTint: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0, 1.0, 0.0);
        #endif
        float along = clamp(uv.x, 0.0, 1.0);
        float openAmt = clamp(vColor.g, 0.0, 1.0);
        float isUlt = vColor.b > 0.5 ? 1.0 : 0.0;
        vec3 pos = position;
        // Curtain height surges sharply during slash and follows open/close breach state
        float archProfile = smoothstep(0.0, 0.11, along) * smoothstep(1.0, 0.89, along);
        float hScale = mix(0.34, isUlt > 0.5 ? 1.05 : 0.62, openAmt);
        pos.y *= archProfile * hScale;
        #ifdef USE_INSTANCING
          vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(pos, 1.0);
        #else
          vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        #endif
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;

      float pRayHash(float n) {
        return fract(sin(n) * 43758.5453123);
      }

      float pRayNoise(float x) {
        float i = floor(x);
        float f = fract(x);
        return mix(pRayHash(i), pRayHash(i + 1.0), f * f * (3.0 - 2.0 * f));
      }

      void main() {
        float along = clamp(vUv.x, 0.0, 1.0);
        float h = clamp(vUv.y, 0.0, 1.0);
        float carveT = clamp(vColor.r, 0.0, 1.0);
        float openAmt = clamp(vColor.g, 0.0, 1.0);
        float isUlt = vColor.b > 0.5 ? 1.0 : 0.0;

        float cutReveal = smoothstep(carveT + 0.04, carveT - 0.03, along);
        float endFade = smoothstep(0.0, 0.06, along) * smoothstep(1.0, 0.9, along);
        if (cutReveal * endFade < 0.005) discard;

        // Sharp sweeping kinetic blade crest moving with carveT
        float crest = exp(-abs(along - carveT) * 14.0) * (1.0 - smoothstep(0.95, 1.0, carveT));
        float crestBody = crest * pow(max(0.0, 1.0 - h), 0.64) * 1.32;

        // Crisp vertical geometric energy shafts + ascending shard streaks rising out of the open rift
        float shaft = pow(0.5 + 0.5 * sin(along * 72.0 + pRayNoise(along * 18.0) * 2.8 - uTime * 1.6), 1.38);
        float riftGlow = exp(-h * 4.2) * (isUlt > 0.5 ? 0.98 : 0.58) * openAmt;
        float streamCurtain = pow(max(0.0, 1.0 - h), 1.35) * (0.28 + shaft * 0.78) * openAmt * (isUlt > 0.5 ? 0.78 : 0.36);

        float sparkX = sin(along * 124.0 + uTime * 1.9);
        float sparkY = sin((h * 8.0 - uTime * 3.4) * 3.14159);
        float sparkStreaks = smoothstep(0.82, 0.97, sparkX * sparkY) * pow(max(0.0, 1.0 - h), 0.7) * openAmt * (isUlt > 0.5 ? 0.85 : 0.45);

        vec3 tint = mix(
          isUlt > 0.5 ? vec3(1.0, 0.85, 0.40) : vec3(0.94, 0.97, 1.0),
          uEnergyColor,
          uHasTint * 0.52
        );
        vec3 col = mix(tint, vec3(1.0), clamp(crestBody + riftGlow * 0.65 + sparkStreaks * 0.8, 0.0, 1.0));
        float alpha = clamp((crestBody + riftGlow + streamCurtain + sparkStreaks * 0.7) * cutReveal * endFade, 0.0, 0.94);
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Purely visual radial architectural ground fractures radiating from planted Monolith walls (mortar_citadel / mortar_barricade).
 * Crisp #0E0E10 ink cracks + shattered stone slab lips, zero gameplay effect.
 */
function createMonolithCrackMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uEnergyColor: { value: new THREE.Color(0xffffff) },
        uHasTint: { value: 0 },
      },
    ]),
    fog: true,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    side: THREE.DoubleSide,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0, 1.0, 0.0);
        #endif
        #ifdef USE_INSTANCING
          vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
        #endif
        vWorldPos = worldPos.xyz;
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec2 vUv;
      varying vec3 vColor;
      varying vec3 vWorldPos;
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;

      float mcHash(float n) {
        return fract(sin(n) * 43758.5453123);
      }

      float glassBend(float t, float seed) {
        float a = (mcHash(seed + 2.4) - 0.5) * 0.16;
        float b = (mcHash(seed + 4.7) - 0.5) * 0.19;
        float c = (mcHash(seed + 8.3) - 0.5) * 0.22;
        return mix(0.0, a, clamp(t / 0.36, 0.0, 1.0))
             + (b - a) * clamp((t - 0.36) / 0.32, 0.0, 1.0)
             + (c - b) * clamp((t - 0.68) / 0.32, 0.0, 1.0);
      }

      vec3 jaggedArmField(vec2 p, float a, float len, float armSeed, float bossAmt, vec2 viewOff) {
        vec2 dir = vec2(cos(a), sin(a));
        vec2 perp = vec2(-dir.y, dir.x);
        float along = dot(p, dir);
        float across = dot(p, perp);
        float t = clamp(along / max(0.08, len), 0.0, 1.0);

        float bend = glassBend(t, armSeed);
        float dMain = abs(across - bend);
        float dDeep = abs(dot(p - viewOff, perp) - bend);

        float inSpan = smoothstep(-0.03, 0.02, along) * smoothstep(len + 0.03, len - 0.05, along);
        float w = mix(mix(0.044, 0.008, pow(t, 0.78)), mix(0.064, 0.011, pow(t, 0.76)), bossAmt);
        float wallMask = smoothstep(w, w * 0.55, dMain) * inSpan;
        float abyssMask = smoothstep(w * 0.68, w * 0.12, dDeep) * wallMask;
        float bevelMask = smoothstep(w * 2.05, w * 0.85, dMain) * inSpan * (1.0 - wallMask * 0.85);

        float forkStart = len * (0.25 + mcHash(armSeed + 9.3) * 0.38);
        float forkSide = mcHash(armSeed + 17.1) > 0.5 ? 1.0 : -1.0;
        float forkAng = a + forkSide * (0.45 + mcHash(armSeed + 21.7) * 0.48);
        vec2 forkOrigin = dir * forkStart + perp * glassBend(forkStart / max(0.08, len), armSeed);
        vec2 fp = p - forkOrigin;
        vec2 fDir = vec2(cos(forkAng), sin(forkAng));
        vec2 fPerp = vec2(-fDir.y, fDir.x);
        float fAlong = dot(fp, fDir);
        float fAcross = dot(fp, fPerp);
        float fLen = len * (0.28 + mcHash(armSeed + 31.4) * 0.28);
        float fT = clamp(fAlong / max(0.06, fLen), 0.0, 1.0);
        float fBend = max(0.0, fT - 0.52) * 0.14 * forkSide;
        float fSpan = smoothstep(0.0, 0.02, fAlong) * smoothstep(fLen + 0.02, fLen - 0.04, fAlong);
        float fW = mix(0.028, 0.005, fT) * mix(1.0, 1.28, bossAmt);
        float fKeep = step(0.24, mcHash(armSeed + 41.0));
        float forkWall = smoothstep(fW, fW * 0.42, abs(fAcross - fBend)) * fSpan * fKeep;
        float forkCore = smoothstep(fW * 0.58, fW * 0.10, abs(dot(fp - viewOff * 0.7, fPerp) - fBend)) * forkWall;

        return vec3(max(wallMask, forkWall * 0.90), max(abyssMask, forkCore * 0.78), bevelMask);
      }

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        if (abs(p.x) > 0.99 || abs(p.y) > 0.99) discard;

        float lifeFade = clamp(vColor.r, 0.0, 1.0);
        float impactFlash = clamp(vColor.g, 0.0, 1.0);
        float isBoss = step(0.5, vColor.b);
        float seed = fract(vColor.b * 2.0) * 53.7 + 1.3;

        // Parallax view offset in local XZ plane so fractures look deeply carved into the slab
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec2 viewOff = clamp(V.xz / max(0.45, abs(V.y)), -0.9, 0.9) * mix(0.022, 0.036, isBoss);

        float stretchAng = mcHash(seed + 1.1) * 6.2831853;
        float ca = cos(stretchAng);
        float sa = sin(stretchAng);
        vec2 pr = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca);
        vec2 vo = vec2(viewOff.x * ca - viewOff.y * sa, viewOff.x * sa + viewOff.y * ca);
        pr.x *= 0.88 + mcHash(seed + 2.3) * 0.28;
        pr.y *= 1.02 + mcHash(seed + 3.7) * 0.34;

        float wallMask = 0.0;
        float abyssMask = 0.0;
        float bevelMask = 0.0;
        for (int i = 0; i < 8; i++) {
          float fi = float(i);
          float armSeed = seed + fi * 11.37;
          float activeArm = max(isBoss, step(0.16, mcHash(armSeed + 5.1)));
          if (activeArm < 0.5) continue;

          float baseAng = (fi / 8.0) * 6.2831853 + (mcHash(armSeed + 1.9) - 0.5) * 0.72;
          float isMajor = step(0.54, mcHash(armSeed + 7.4));
          float armLen = mix(
            0.36 + mcHash(armSeed + 2.8) * 0.34,
            0.74 + mcHash(armSeed + 2.8) * 0.23,
            isMajor
          ) * mix(0.92, 1.04, isBoss);

          vec3 res = jaggedArmField(pr, baseAng, armLen, armSeed, isBoss, vo);
          wallMask = max(wallMask, res.x);
          abyssMask = max(abyssMask, res.y);
          bevelMask = max(bevelMask, res.z * 0.62);
        }

        // Fractured polygonal core pit instead of a flat round hole
        float r = length(pr);
        float hex = max(abs(pr.x), max(abs(0.5 * pr.x + 0.866 * pr.y), abs(0.5 * pr.x - 0.866 * pr.y)));
        float hexDeep = max(abs(pr.x - vo.x), max(abs(0.5 * (pr.x - vo.x) + 0.866 * (pr.y - vo.y)), abs(0.5 * (pr.x - vo.x) - 0.866 * (pr.y - vo.y))));
        float centerWall = 1.0 - smoothstep(0.05, 0.115 + isBoss * 0.035, hex);
        float centerAbyss = 1.0 - smoothstep(0.02, 0.075 + isBoss * 0.025, hexDeep);
        wallMask = clamp(max(wallMask, centerWall), 0.0, 1.0);
        abyssMask = clamp(max(abyssMask, centerAbyss * centerWall), 0.0, 1.0);

        // Recessed obsidian canyon palette + subsurface glowing magma/energy veins
        float emberPulse = 0.74 + 0.26 * sin(uTime * 6.8 + r * 8.0 + seed);
        vec3 wallLip = mix(vec3(0.22, 0.23, 0.28), vec3(0.26, 0.16, 0.16), isBoss);
        vec3 basaltWall = vec3(0.055, 0.058, 0.078);
        vec3 voidPit = vec3(0.012, 0.013, 0.022);
        vec3 playerCore = mix(vec3(0.32, 0.86, 1.0), uEnergyColor, uHasTint * 0.72);
        vec3 bossLava = mix(vec3(0.98, 0.14, 0.24), vec3(1.0, 0.82, 0.42), clamp(impactFlash * 1.15 + abyssMask * 0.48, 0.0, 1.0));
        vec3 coreGlow = mix(playerCore, bossLava, isBoss);

        vec3 col = mix(wallLip, basaltWall, clamp(wallMask * 0.96, 0.0, 1.0));
        col = mix(col, voidPit, clamp(abyssMask * 0.92, 0.0, 1.0));
        float glowPower = isBoss > 0.5
          ? clamp(impactFlash * 1.05 + lifeFade * 0.52 * emberPulse, 0.0, 1.0)
          : clamp(impactFlash * 0.95 + lifeFade * 0.22 * emberPulse, 0.0, 1.0);
        col = mix(col, coreGlow * 1.25, clamp(abyssMask * glowPower, 0.0, 1.0));
        col += vec3(1.0, 0.97, 0.90) * abyssMask * impactFlash * 0.72;

        float alpha = clamp((wallMask * 0.96 + bevelMask * 0.58) * lifeFade, 0.0, 0.97);
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Architectural lethal telegraph shader for Boss Slams, Donut Coronas, and Gravity Wells.
 * PlaneGeometry(2, 2) flat XZ -> local radius 1.0 maps 1:1 to world damage radius.
 * instanceColor channels:
 *   r = charge progress (0 -> 1)
 *   g = innerSafeRatio (0 = solid slam, >0 = safe inner circle cutout for donut attacks)
 *   b = mode (0.0 = standard enemy slam, 0.45 = devastating boss slam, 0.85 = pull well, 1.0 = push gale)
 */
function createBossSlamTelegraphMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
      },
    ]),
    fog: true,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    side: THREE.DoubleSide,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(0.5, 0.0, 0.45);
        #endif
        #ifdef USE_INSTANCING
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        #endif
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec2 vUv;
      varying vec3 vColor;
      uniform float uTime;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        float prog = clamp(vColor.r, 0.0, 1.0);
        float inner = clamp(vColor.g, 0.0, 0.92);
        float mode = floor(vColor.b);
        float fade = 2.0 * fract(vColor.b);
        if (r < inner - 0.01) discard;
        float angle = atan(p.y, p.x);
        float segment = abs(fract(angle * 1.909859 + 0.5) - 0.5);
        float grad = max(0.003, fwidth(r));
        float border = 1.0 - smoothstep(0.009, 0.009 + grad, abs(r - 0.98));
        float ticks = (1.0 - smoothstep(0.025, 0.065, segment))
          * smoothstep(0.82, 0.86, r) * (1.0 - smoothstep(0.96, 0.98, r));
        float inside = step(0.02, inner) * (1.0 - smoothstep(0.009, 0.018, abs(r - inner)));
        float guideRadius = mix(inner, 0.95, prog);
        if (mode >= 2.0) {
          float direction = mode >= 3.0 ? 1.0 : -1.0;
          guideRadius = 0.16 + 0.74 * fract(0.2 + uTime * 0.65 * direction);
        }
        float guide = (1.0 - smoothstep(0.011, 0.032, abs(r - guideRadius)))
          * smoothstep(0.08, 0.18, segment);
        float hatchCoord = fract((p.x + p.y) * 14.0);
        float hatch = (1.0 - smoothstep(0.02, 0.10, abs(hatchCoord - 0.5))) * smoothstep(0.83, 0.97, r);
        float urgency = smoothstep(0.55, 1.0, prog);
        if (mode >= 4.0) {
          // High-visibility Cube Realm mortar impact zone: bold crimson outer border, soft warning fill, crisp closing inner ring!
          float boldBorder = 1.0 - smoothstep(0.028, 0.056, abs(r - 0.955));
          float darkRim = 1.0 - smoothstep(0.012, 0.026, abs(r - 0.985));
          float pulse = 0.78 + 0.22 * sin(uTime * 11.0 + prog * 6.0);
          float closeRing = 1.0 - smoothstep(0.022, 0.048, abs(r - mix(0.12, 0.94, prog)));
          float innerFill = smoothstep(0.96, 0.85, r) * (0.14 + 0.16 * prog) * pulse;
          vec3 crimson = mix(vec3(0.92, 0.16, 0.20), vec3(1.0, 0.10, 0.14), urgency);
          vec3 colM = mix(crimson, vec3(0.08, 0.05, 0.06), darkRim * 0.75);
          colM = mix(colM, vec3(1.0, 0.86, 0.84), closeRing * 0.45);
          float alphaM = fade * clamp(innerFill + boldBorder * 0.78 + darkRim * 0.55 + closeRing * 0.72 + ticks * 0.42, 0.0, 0.84);
          if (alphaM < 0.005) discard;
          gl_FragColor = vec4(colM, alphaM);
          #include <fog_fragment>
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          return;
        }
        vec3 rust = mix(vec3(0.44, 0.14, 0.16), vec3(0.78, 0.22, 0.22), urgency);
        if (mode >= 3.0) rust = vec3(0.66, 0.32, 0.13);
        vec3 col = mix(rust, vec3(0.14, 0.08, 0.09), max(border, inside) * 0.64);
        float alpha = fade * clamp(0.044 + hatch * 0.05 + border * 0.43
          + inside * 0.36 + ticks * 0.31 + guide * 0.22, 0.0, 0.56);
        if (alpha < 0.003) discard;
        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Continuous Dimensional Abyss Rift & Glass-Fracture Fissure (Sillage):
 * Gapless mitered fault ribbon inspired by the Pendulum Breach, featuring a deep abyss void trench,
 * incandescent molten lips, matte #0E0E10 ink borders, deterministic tempered-glass cleavage rays,
 * concentric tension cross-bridges, 1.0s footstep opening mini-animation, and 5.0s exhaustion.
 */
function createTrailTileMaterial(): THREE.ShaderMaterial {
  return createTrailGroundMaterial();
}

function createScytheGhostMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uEnergyColor: { value: new THREE.Color(0x67e8f9) },
      uHasTint: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      varying vec3 vColor;
      void main() {
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(0.4, 1.0, 1.0);
        #endif
        #ifdef USE_INSTANCING
          vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          vec3 n = normalize(mat3(instanceMatrix) * normal);
        #else
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vec3 n = normal;
        #endif
        vViewNormal = normalize(normalMatrix * n);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      varying vec3 vColor;
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;

      void main() {
        float alphaBase = clamp(vColor.r, 0.0, 0.95);
        if (alphaBase < 0.01) discard;
        float ndotv = abs(dot(normalize(vViewNormal), normalize(vViewDir)));
        float fresnel = pow(1.0 - clamp(ndotv, 0.0, 1.0), 1.65);
        vec3 baseTint = mix(vec3(0.76, 0.94, 1.0), uEnergyColor, uHasTint);
        vec3 col = mix(baseTint, vec3(1.0), clamp(0.32 + fresnel * 0.58, 0.0, 1.0));
        float alpha = clamp(alphaBase * (0.58 + fresnel * 0.55), 0.0, 0.92);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createVortexRingMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uEnergyColor: { value: new THREE.Color(0xffffff) },
      uHasTint: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0);
        #endif
        #ifdef USE_INSTANCING
          vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        #endif
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;

      ${opticalSpectrum(0)}

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0 || r < 0.14) discard;
        float ang = atan(p.y, p.x);
        float dir = vColor.b > 0.5 ? 1.0 : -1.0;
        float spiral = 0.5 + 0.5 * sin(ang * 3.0 + r * 11.0 * dir - uTime * 4.6);
        float fineSwirl = 0.5 + 0.5 * sin(ang * 6.0 - r * 18.0 * dir + uTime * 2.9);

        // Opaque dense accretion belt between center and outer edge, fading softly to transparent at outer rim
        float midBelt = exp(-pow((r - 0.52) * 4.3, 2.0));
        float innerEdge = smoothstep(0.16, 0.34, r);
        float outerSoftFade = pow(smoothstep(1.0, 0.56, r), 1.75);
        float innerPhoton = exp(-pow((r - 0.32) * 10.5, 2.0)) * 0.45;
        float beltDensity = (midBelt * (0.76 + 0.24 * spiral) + fineSwirl * midBelt * 0.22 + innerPhoton) * innerEdge * outerSoftFade;

        // Dynamic relativistic chromatic Doppler spectrum swirling around the event horizon (seamless 360° periodic loop)
        float normAng = (ang < 0.0 ? ang + 6.2831853 : ang) / 6.2831853;
        float dopplerPhase = fract(normAng * 1.0 + r * 1.25 * dir - uTime * 0.38);
        vec3 chromaticDoppler = spectrumColor(dopplerPhase);

        // vColor.r: 0=singularity (energy tint), 0.5=wormhole_in (cyan), 1.0=wormhole_out (violet-amber)
        vec3 baseTint = mix(vec3(0.84, 0.88, 1.0), uEnergyColor, uHasTint);
        vec3 portalIn = vec3(0.08, 0.85, 0.98);
        vec3 portalOut = vec3(0.82, 0.36, 0.98);
        vec3 tint = vColor.r < 0.25 ? baseTint : (vColor.r < 0.75 ? portalIn : portalOut);

        // Harmonic fusion: iridescent Doppler rainbow infused with player energy & portal accents
        vec3 accretionFlow = mix(chromaticDoppler, tint, 0.35);
        vec3 col = mix(accretionFlow, vec3(1.0), clamp(innerPhoton * 0.85 + spiral * midBelt * 0.22, 0.0, 1.0));
        float alpha = clamp(beltDensity * 0.94, 0.0, 0.90);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createGuillotineFrameMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uEnergyColor: { value: new THREE.Color(0xffffff) },
      uHasTint: { value: 0.0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0);
        #endif
        #ifdef USE_INSTANCING
          vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        #endif
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;

      void main() {
        // vColor.r = lock progress [0..1], vColor.g = isGrid (0 or 1), vColor.b = snap flash [0..1]
        float lockProg = clamp(vColor.r, 0.0, 1.0);
        float isGrid = step(0.5, vColor.g);
        float snapFlash = clamp(vColor.b, 0.0, 1.0);

        vec2 p = (vUv - 0.5) * 2.0; // [-1..1]
        vec2 ap = abs(p);
        float edgeDist = max(ap.x, ap.y);

        // Subtle ground architectural corner brackets + razor impact scar on snap
        float inCorner = step(0.72, min(ap.x, ap.y));
        float bracket = smoothstep(0.92, 0.965, edgeDist) * inCorner * (1.0 - smoothstep(0.99, 1.0, edgeDist));

        // Very subtle floor shadow tint ramping up right before blade drop
        float interiorFill = (0.03 + lockProg * 0.075 + snapFlash * 0.28) * step(edgeDist, 0.96);

        // Razor impact line on the floor along the cutting axis (sharpens dramatically on snap)
        float cutX = smoothstep(0.025 + snapFlash * 0.085, 0.003, ap.y) * mix(0.25 + 0.35 * lockProg, 1.0, snapFlash);
        float cutZ = isGrid * smoothstep(0.025 + snapFlash * 0.085, 0.003, ap.x) * mix(0.25 + 0.35 * lockProg, 1.0, snapFlash);

        float shape = clamp(bracket * 1.1 + max(cutX, cutZ) * (0.6 + snapFlash * 0.75) + interiorFill, 0.0, 1.0);
        if (shape < 0.01) discard;

        vec3 darkInk = vec3(0.11, 0.11, 0.14);
        vec3 tint = mix(vec3(0.96, 0.98, 1.0), uEnergyColor, uHasTint * 0.85);
        vec3 baseCol = mix(darkInk, tint, clamp(max(cutX, cutZ) * 0.85 + snapFlash * 0.9, 0.0, 1.0));
        vec3 col = mix(baseCol, vec3(1.0), snapFlash * 0.72);
        float alpha = clamp(shape * (0.48 + lockProg * 0.3 + snapFlash * 0.3), 0.0, 0.92);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createResonanceHaloMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uEnergyColor: { value: new THREE.Color(0xffffff) },
      uHasTint: { value: 0.0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0);
        #endif
        #ifdef USE_INSTANCING
          vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        #endif
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;

      void main() {
        // vColor.r = crescendo intensity [0..1], vColor.g = life ratio [0..1]
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        float angle = atan(p.y, p.x);
        float harmonicRipple = sin(r * 18.0 - uTime * 9.5 + vColor.r * 4.0) * 0.5 + 0.5;
        float outerRing = smoothstep(0.84, 0.92, r) * (1.0 - smoothstep(0.95, 1.0, r));
        float midRing = smoothstep(0.48, 0.54, r) * (1.0 - smoothstep(0.58, 0.64, r)) * (0.65 + 0.35 * sin(angle * 6.0 + uTime * 6.0));
        float waves = harmonicRipple * smoothstep(1.0, 0.25, r) * 0.38;

        float mask = clamp(outerRing * 1.15 + midRing * 0.8 + waves, 0.0, 1.0);
        if (mask < 0.02) discard;

        // Colorful fractal spectral diffraction along harmonic ripples and angular interference
        float diffPhase = r * 2.4 + angle * 0.48 - uTime * 0.85 + vColor.r * 0.65;
        vec3 spectrum = 0.54 + 0.46 * cos(6.28318 * (diffPhase + vec3(0.0, 0.33, 0.67)));
        vec3 baseTint = mix(spectrum, mix(spectrum, uEnergyColor, 0.52), uHasTint);
        vec3 col = mix(baseTint, vec3(1.0, 0.96, 0.84), vColor.r * 0.35 + outerRing * 0.25);
        float alpha = mask * (0.55 + 0.35 * vColor.g);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createFractalDiffractionMirrorMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uEnergyColor: { value: new THREE.Color(0xffffff) },
      uHasTint: { value: 0.0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec3 vLocalPos;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vInstData;
      void main() {
        vLocalPos = position;
        #ifdef USE_INSTANCING_COLOR
          vInstData = instanceColor;
        #else
          vInstData = vec3(1.0, 0.0, 0.0);
        #endif
        #ifdef USE_INSTANCING
          vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          vNormalView = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        #else
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalView = normalize(normalMatrix * normal);
        #endif
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec3 vLocalPos;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vInstData;
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;

      void main() {
        // vInstData: r = hpRatio [0..1], g = pulseFlash [0..1], b = per-clone spectral phase
        vec3 n = normalize(vNormalView);
        vec3 v = normalize(vViewPos);
        float ndotv = clamp(abs(dot(n, v)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 1.75);

        // Multi-octave 3D fractal folding for crisp kaleidoscopic diffraction bands across mirror facets
        vec3 p = vLocalPos * 2.15;
        float f1 = abs(fract(p.x + p.y - p.z + uTime * 0.22 + vInstData.b) - 0.5) * 2.0;
        float f2 = abs(fract((p.x * 2.1 - p.z * 1.9 + p.y * 1.6) - uTime * 0.34) - 0.5) * 2.0;
        float f3 = abs(fract((f1 + f2) * 2.4 + ndotv * 1.2) - 0.5) * 2.0;
        float fractalPattern = f1 * 0.45 + f2 * 0.35 + f3 * 0.20;

        // Sharp geometric cube-edge bezel glow
        vec3 aPos = abs(vLocalPos);
        float edgeMetric = max(min(aPos.x, aPos.y), max(min(aPos.y, aPos.z), min(aPos.x, aPos.z)));
        float edgeBezel = smoothstep(0.56, 0.72, edgeMetric);

        // Vivid full-spectrum chromatic diffraction (magenta, gold, emerald, cyan, violet, rose)
        float phase = fractalPattern * 1.45 + fresnel * 1.15 + uTime * 0.38 + vInstData.b * 1.7;
        vec3 rainbow = 0.52 + 0.48 * cos(6.28318 * (phase + vec3(0.0, 0.33, 0.67)));
        vec3 rainbowHi = 0.58 + 0.42 * cos(6.28318 * (phase * 1.6 + 0.22 + vec3(0.15, 0.48, 0.82)));

        // Keep vivid multi-color fractal diffraction primary, gently harmonizing with custom energy skin if set
        vec3 spectral = mix(rainbow, rainbowHi, f3 * 0.55 + edgeBezel * 0.45);
        vec3 col = mix(spectral, mix(spectral, uEnergyColor, 0.32), uHasTint);

        // Bright prismatic specular shimmer along facets & bezels + pulse flash on taunt/fire
        float facetSpark = pow(clamp(1.0 - abs(f2 - 0.5) * 2.0, 0.0, 1.0), 3.0);
        col += vec3(1.0) * (edgeBezel * 0.48 + facetSpark * 0.26 + vInstData.g * 0.38);

        // Subtle glass translucency that stays crisp & luminous over light or dark arenas
        float hpDim = 0.74 + vInstData.r * 0.26;
        float alpha = clamp((0.36 + fresnel * 0.42 + edgeBezel * 0.36 + vInstData.g * 0.16) * hpDim, 0.28, 0.94);

        gl_FragColor = vec4(col * hpDim, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createEnemyTelegraphMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0);
        #endif
        #ifdef USE_INSTANCING
          vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        #endif
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      uniform float uTime;

      void main() {
        // Tactical thin dashed targeting sightline — unmistakably distinct from the thick solid fired beam!
        // vColor.r = charge [0..1], vColor.g = pattern style (0=standard/sniper, 0.5=sweep, 1=burst), vColor.b = sweep sign
        float charge = clamp(vColor.r, 0.0, 1.0);
        float patternCode = vColor.g;
        float sweepSign = floor(vColor.b) > 0.5 ? 1.0 : -1.0;
        float fade = 2.0 * fract(vColor.b);

        float across = abs(vUv.x - 0.5) * 2.0;
        float signedX = (vUv.x - 0.5) * 2.0;
        float ends = smoothstep(0.0, 0.03, vUv.y) * (1.0 - smoothstep(0.94, 1.0, vUv.y));

        // Razor-thin dashed center sightline (NO glowing white plasma core!)
        float isSweep = step(0.28, patternCode) * step(patternCode, 0.72);
        float isBurst = step(0.75, patternCode);
        float dashFreq = mix(26.0, 44.0, isBurst);
        float dashPhase = vUv.y * dashFreq - uTime * mix(6.5, 14.0, charge);
        // Directional chevron offset on sweeping telegraphs so player sees sweep direction before firing
        dashPhase += isSweep * signedX * sweepSign * 0.55;
        float dashMask = smoothstep(0.28, 0.42, fract(dashPhase));
        float centerThread = smoothstep(0.28, 0.06, across) * dashMask;

        // Bright converging outer calibration brackets that close inward as charge -> 1
        float railPos = mix(0.88, 0.22, charge);
        float railLine = smoothstep(0.14, 0.03, abs(across - railPos));
        float railTicks = smoothstep(0.38, 0.54, fract(vUv.y * 14.0 - uTime * 4.5));
        float rails = railLine * mix(0.56, 0.96, railTicks);

        // Tetra Archer 2s pale-to-intense-crimson dashed laser sightline (patternCode ~ 0.15)
        float isArrowAim = step(0.10, patternCode) * step(patternCode, 0.22);
        if (isArrowAim > 0.5) {
          float aimDash = smoothstep(0.24, 0.38, fract(vUv.y * 30.0 - uTime * mix(5.0, 12.0, charge)));
          float coreLine = smoothstep(0.32, 0.06, across) * aimDash;
          float outerGlow = smoothstep(0.62, 0.18, across) * aimDash * 0.45;
          vec3 paleStart = vec3(1.0, 0.88, 0.82);
          vec3 midRose = vec3(1.0, 0.38, 0.34);
          vec3 deepCrimson = vec3(1.0, 0.06, 0.14);
          vec3 aimCol = charge < 0.5
            ? mix(paleStart, midRose, charge * 2.0)
            : mix(midRose, deepCrimson, (charge - 0.5) * 2.0);
          float aimAlpha = fade * (coreLine * 0.96 + outerGlow) * ends * mix(0.48, 0.94, charge);
          if (aimAlpha < 0.01) discard;
          gl_FragColor = vec4(aimCol, aimAlpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          return;
        }

        // Urgency strobe only in final locked lock-on window
        float locked = smoothstep(0.66, 0.78, charge);
        float blink = mix(0.78, 1.0, locked);

        vec3 aimAmber = vec3(1.0, 0.68, 0.14);
        vec3 sweepOrange = vec3(1.0, 0.48, 0.08);
        vec3 lockCrimson = vec3(1.0, 0.14, 0.26);
        vec3 baseCol = mix(aimAmber, sweepOrange, isSweep);
        vec3 col = mix(baseCol, lockCrimson, clamp(locked * 0.85 + isBurst * 0.45, 0.0, 1.0));

        float patternAlpha = clamp(centerThread * 0.96 + rails * 0.68, 0.0, 1.0);
        float alpha = fade * patternAlpha * ends * blink * mix(0.38, 0.68, charge);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createLightningShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uEnergyColor: { value: new THREE.Color(0xffffff) },
        uHasTint: { value: 0 },
      },
    ]),
    fog: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0);
        #endif
        #ifdef USE_INSTANCING
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        #endif
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec2 vUv;
      varying vec3 vColor;
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;

      float hash1(float n) {
        return fract(sin(n) * 43758.5453123);
      }

      float zigOffset(float y, float seed, float freq) {
        float t = y * freq;
        float i = floor(t);
        float f = fract(t);
        float a = hash1(i + seed) * 2.0 - 1.0;
        float b = hash1(i + 1.0 + seed) * 2.0 - 1.0;
        return mix(a, b, f);
      }

      void main() {
        float seed = vColor.r * 57.0 + floor(uTime * 26.0) * 13.7;
        float endPin = sin(clamp(vUv.y, 0.0, 1.0) * 3.14159265);
        float mainPath = 0.5
          + zigOffset(vUv.y, seed, 9.0) * 0.24 * endPin
          + zigOffset(vUv.y, seed * 1.7, 23.0) * 0.09 * endPin;
        float forkPath = 0.5
          + zigOffset(vUv.y, seed + 41.3, 12.0) * 0.34 * endPin;

        float dMain = abs(vUv.x - mainPath);
        float dFork = abs(vUv.x - forkPath);

        // vUv.y = 1.0 is start (x1,z1), vUv.y = 0.0 is far tip (x2,z2)
        float isSpasm = 1.0 - step(0.7, vColor.g);
        float tipTaper = mix(smoothstep(0.0, 0.20, vUv.y), smoothstep(0.0, 0.55, vUv.y), isSpasm);
        float widthScale = mix(0.32, 1.0, tipTaper);
        float dMainTapered = dMain / widthScale;
        float dForkTapered = dFork / max(0.42, widthScale);

        float core = exp(-dMainTapered * dMainTapered * 420.0);
        float corona = exp(-dMainTapered * dMainTapered * 42.0) * 0.78 + exp(-dForkTapered * dForkTapered * 130.0) * 0.46;
        float contrastHalo = exp(-dMainTapered * dMainTapered * 18.0) * 0.52;
        float startFade = (1.0 - smoothstep(0.94, 1.0, vUv.y));
        float tipFade = mix(smoothstep(0.0, 0.14, vUv.y), pow(smoothstep(0.0, 0.42, vUv.y), 1.15), isSpasm);
        float ends = startFade * tipFade;

        // Dark cobalt/indigo outer contrast corona in Prism Classic, or vivid crimson for Pylône Tesla hostile whips (vColor.b < 0.2)
        float isHostileArc = 1.0 - step(0.2, vColor.b);
        float isEchoArc = (1.0 - step(0.65, vColor.b)) * (1.0 - isHostileArc);
        vec3 echoOuter = vec3(0.10, 0.32, 0.62);
        vec3 echoMid = vec3(0.45, 0.88, 1.0);
        vec3 outerDark = mix(mix(vec3(0.09, 0.14, 0.36), uEnergyColor * 0.35, uHasTint), echoOuter, isEchoArc);
        vec3 midArc = mix(mix(vec3(0.32, 0.68, 1.0), uEnergyColor * 1.15, uHasTint), echoMid, isEchoArc);
        outerDark = mix(outerDark, vec3(0.45, 0.04, 0.08), isHostileArc);
        midArc = mix(midArc, vec3(1.0, 0.22, 0.28), isHostileArc);
        vec3 col = mix(outerDark, midArc, clamp(corona * 1.15, 0.0, 1.0));
        col = mix(col, vec3(1.0, 0.99, 1.0), clamp(core * 1.35, 0.0, 1.0));
        float alpha = clamp((core + corona + contrastHalo) * ends, 0.0, 1.0) * mix(1.0, 0.72, isEchoArc);

        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Arena 4 Elite — Octaèdre Champ de Force: low-poly diamond-faceted translucent/softly glowing polyhedral barrier.
 * Instance color encodes: r = hpRatio [0..1], g = flash [0..1], b = regrowWeakness [0..1].
 */
function createForcefieldDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      { uTime: { value: 0 } },
    ]),
    fog: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 vViewPos;
      varying vec3 vWorldPos;
      varying vec3 vColor;
      varying vec3 vBary;
      void main() {
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0, 0.0, 0.0);
        #endif
        int vid = gl_VertexID % 3;
        vBary = vid == 0 ? vec3(1.0, 0.0, 0.0) : (vid == 1 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0));
        #ifdef USE_INSTANCING
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        #endif
        vWorldPos = wp.xyz;
        vViewPos = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec3 vViewPos;
      varying vec3 vWorldPos;
      varying vec3 vColor;
      varying vec3 vBary;
      uniform float uTime;

      void main() {
        vec3 n = normalize(cross(dFdx(vViewPos), dFdy(vViewPos)));
        vec3 v = normalize(vViewPos);
        float fresnel = pow(1.0 - abs(dot(n, v)), 1.9);
        float minBary = min(vBary.x, min(vBary.y, vBary.z));
        float fw = max(0.004, fwidth(minBary));
        float facetEdge = 1.0 - smoothstep(0.014, 0.014 + fw * 2.1, minBary);
        float hpRatio = clamp(vColor.r, 0.0, 1.0);
        float hitFlash = clamp(vColor.g, 0.0, 1.0);
        float regrow = clamp(vColor.b, 0.0, 1.0);
        float shimmer = 0.88 + 0.12 * sin(uTime * 3.4 + vWorldPos.y * 2.8);

        vec3 healthyCyan = vec3(0.32, 0.78, 0.98);
        vec3 damagedTeal = vec3(0.56, 0.88, 0.96);
        vec3 baseCol = mix(damagedTeal, healthyCyan, hpRatio);
        vec3 col = mix(baseCol, vec3(0.95, 0.99, 1.0), clamp(facetEdge * 0.72 + fresnel * 0.45 + hitFlash * 0.85, 0.0, 1.0));
        float baseAlpha = mix(0.24, 0.11, regrow) + fresnel * 0.28 + facetEdge * 0.46 + hitFlash * 0.26;
        float alpha = clamp(baseAlpha * shimmer, 0.0, 0.76);
        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Arena 3 Elite — Tore Soigneur: Aurora Borealis luminous multi-hue healing curtain wave (10 m radius).
 * Instance color encodes: r = prog [0..1].
 */
function createAuroraPulseMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      { uTime: { value: 0 } },
    ]),
    fog: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(0.5);
        #endif
        #ifdef USE_INSTANCING
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        #endif
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec2 vUv;
      varying vec3 vColor;
      uniform float uTime;

      void main() {
        float prog = clamp(vColor.r, 0.0, 1.0);
        float fade = sin(prog * 3.14159265) * (1.0 - smoothstep(0.72, 1.0, prog));
        float angle = vUv.x * 6.2831853;
        float ribbon = 0.5 + 0.5 * sin(angle * 7.0 + uTime * 3.6 + vUv.y * 4.5);
        float ribbon2 = 0.5 + 0.5 * sin(angle * 13.0 - uTime * 2.4 + vUv.y * 2.2);
        float verticalMask = smoothstep(0.0, 0.18, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
        vec3 emerald = vec3(0.16, 0.94, 0.68);
        vec3 cyan = vec3(0.24, 0.84, 0.98);
        vec3 violet = vec3(0.68, 0.44, 0.98);
        vec3 col = mix(emerald, cyan, ribbon);
        col = mix(col, violet, ribbon2 * vUv.y * 0.85);
        float alpha = fade * verticalMask * (0.34 + 0.48 * ribbon * ribbon2);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Arena 5 Elite — Pylône Tesla: stylized Magic Geometry 5m octagonal-diamond electric perimeter (NOT a plain flat circle!).
 * Instance color encodes: r = zapping [0..1], g = seed [0..1].
 */
function createTeslaZoneMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      { uTime: { value: 0 } },
    ]),
    fog: true,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    side: THREE.DoubleSide,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(0.0);
        #endif
        #ifdef USE_INSTANCING
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        #endif
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec2 vUv;
      varying vec3 vColor;
      uniform float uTime;

      float octDist(vec2 p) {
        vec2 a = abs(p);
        return max(max(a.x, a.y), (a.x + a.y) * 0.70710678);
      }

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.02) discard;
        float zapping = clamp(vColor.r, 0.0, 1.0);
        float seed = vColor.g * 6.2831;
        float ang = atan(p.y, p.x);

        // Slowly rotating octagonal geometric perimeter + counter-rotating inner diamond lattice
        float rot1 = uTime * mix(0.45, 1.25, zapping) + seed;
        float c1 = cos(rot1), s1 = sin(rot1);
        vec2 p1 = vec2(p.x * c1 - p.y * s1, p.x * s1 + p.y * c1);
        float od = octDist(p1);
        // Electric jitter along the octagonal edge
        float crackle = sin(ang * 16.0 + uTime * 22.0 + seed) * 0.014 * mix(0.6, 1.4, zapping);
        float outerEdge = 1.0 - smoothstep(0.014, 0.036, abs(od - (0.91 + crackle)));

        // 8 crisp architectural corner chevrons
        float seg = abs(fract(ang * 1.2732395 + rot1 * 0.159155 + 0.5) - 0.5);
        float chevrons = (1.0 - smoothstep(0.03, 0.08, seg)) * smoothstep(0.72, 0.78, od) * (1.0 - smoothstep(0.92, 0.96, od));

        // Inner dashed diamond ring
        float rot2 = -uTime * 0.35 + seed;
        float c2 = cos(rot2), s2 = sin(rot2);
        vec2 p2 = vec2(p.x * c2 - p.y * s2, p.x * s2 + p.y * c2);
        float dInner = octDist(p2);
        float innerDash = smoothstep(0.25, 0.45, fract(ang * 2.546479 + uTime * 1.8));
        float innerEdge = (1.0 - smoothstep(0.01, 0.025, abs(dInner - 0.68))) * innerDash * 0.52;

        float interiorWash = (1.0 - smoothstep(0.1, 0.92, od)) * mix(0.045, 0.13, zapping);
        vec3 idleCol = vec3(0.96, 0.24, 0.34);
        vec3 zapCol = vec3(1.0, 0.12, 0.22);
        vec3 col = mix(idleCol, zapCol, zapping);
        col = mix(col, vec3(1.0, 0.94, 0.92), clamp(outerEdge * 0.55 + chevrons * 0.4, 0.0, 1.0));
        float alpha = clamp(interiorWash + outerEdge * mix(0.72, 0.95, zapping) + chevrons * 0.68 + innerEdge, 0.0, 0.88);
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createChronoDialMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      { uTime: { value: 0 } },
    ]),
    fog: true,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    side: THREE.DoubleSide,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0);
        #endif
        #ifdef USE_INSTANCING
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        #endif
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec2 vUv;
      varying vec3 vColor;
      uniform float uTime;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        float lifeRatio = clamp(vColor.r, 0.0, 1.0);
        float seed = vColor.g * 6.2831;
        float ang = atan(p.y, p.x);

        // Outer & inner gilded astronomical clock rings
        float outerRing = 1.0 - smoothstep(0.015, 0.042, abs(r - 0.94));
        float midRing = 1.0 - smoothstep(0.012, 0.032, abs(r - 0.68));
        float hubRing = 1.0 - smoothstep(0.015, 0.04, abs(r - 0.14));

        // 12 crisp radial clock-hour numerals/ticks rotating gently
        float rotAng = ang - uTime * 0.22 + seed;
        float sector = abs(fract(rotAng / (6.2831853 / 12.0) + 0.5) - 0.5) * 2.0;
        float tickLine = (1.0 - smoothstep(0.04, 0.12, sector)) * step(0.72, r) * step(r, 0.93);

        // Sweeping minute & hour geometric hands
        float minAng = -uTime * 1.45 + seed;
        float hrAng = -uTime * 0.36 + seed;
        vec2 minDir = vec2(cos(minAng), sin(minAng));
        vec2 hrDir = vec2(cos(hrAng), sin(hrAng));
        float minDist = abs(p.x * (-minDir.y) + p.y * minDir.x);
        float minHand = (1.0 - smoothstep(0.012, 0.028, minDist)) * step(0.0, dot(p, minDir)) * step(r, 0.84);
        float hrDist = abs(p.x * (-hrDir.y) + p.y * hrDir.x);
        float hrHand = (1.0 - smoothstep(0.018, 0.036, hrDist)) * step(0.0, dot(p, hrDir)) * step(r, 0.54);

        // Subtle temporal dilation field fill
        float pulse = 0.5 + 0.5 * sin(uTime * 3.5 - r * 8.0 + seed);
        float fill = (0.14 + 0.08 * pulse) * (1.0 - smoothstep(0.88, 1.0, r));

        vec3 goldCol = vec3(0.92, 0.76, 0.30);
        vec3 chronoBlue = vec3(0.22, 0.74, 0.97);
        float lineMask = clamp(outerRing + midRing * 0.75 + hubRing + tickLine * 0.9 + minHand + hrHand, 0.0, 1.0);
        vec3 col = mix(chronoBlue * 0.85, goldCol, clamp(outerRing + tickLine + hrHand * 0.8, 0.0, 1.0));
        col = mix(col, vec3(0.95, 0.98, 1.0), minHand * 0.65);

        float fadeEdge = smoothstep(0.0, 0.15, lifeRatio) * smoothstep(0.0, 0.08, 1.0 - lifeRatio + 0.08);
        float alpha = clamp(fill + lineMask * 0.78, 0.0, 0.92) * fadeEdge;
        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createFlareMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uEnergyColor: { value: new THREE.Color(0xffffff) },
        uHasTint: { value: 0 },
        tBakedFlare: { value: null },
        uUseBaked: { value: 0 },
      },
    ]),
    fog: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0);
        #endif
        #ifdef USE_INSTANCING
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        #endif
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec2 vUv;
      varying vec3 vColor;
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;
      uniform sampler2D tBakedFlare;
      uniform float uUseBaked;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float core;
        float starburst;
        float anamorph;
        float halos;
        float mask;

        if (uUseBaked > 0.5) {
          vec4 baked = texture2D(tBakedFlare, vUv);
          core = baked.r * 1.65;
          starburst = baked.r * 0.75;
          anamorph = baked.g * 1.25;
          halos = baked.b * 0.95;
          mask = baked.a;
        } else {
          float r = length(p);
          if (r >= 1.0) discard;
          float ang = atan(p.y, p.x);

          // 1. Controlled core falloff (prevents blinding white pops on kill stacks)
          core = exp(-r * r * 22.0) * 0.85 + exp(-r * 5.5) * 0.30;

          // 2. Volumetric Starburst / Radial God Rays (32 fine beams)
          float rays1 = pow(abs(cos(ang * 16.0)), 12.0) * 0.45;
          float rays2 = pow(abs(sin(ang * 32.0)), 16.0) * 0.25;
          float rays3 = pow(abs(cos(ang * 8.0)), 6.0) * 0.32;
          starburst = (rays1 + rays2 + rays3) * exp(-r * 2.5);

          // 3. Sharp Anamorphic Horizontal Streak with chromatic fringes
          anamorph = exp(-abs(p.y) * 44.0) * exp(-abs(p.x) * 0.55) * 0.72;

          // 4. Prismatic Chromatic Halo Rings & Optical Aperture Ghosts
          float halo1 = smoothstep(0.05, 0.0, abs(r - 0.44)) * 0.26;
          float halo2 = smoothstep(0.07, 0.0, abs(r - 0.72)) * 0.14;
          float ghost1 = smoothstep(0.12, 0.0, length(p - vec2(-0.46, 0.01))) * 0.20;
          float ghost2 = smoothstep(0.08, 0.0, length(p - vec2(0.56, -0.02))) * 0.14;
          halos = halo1 + halo2 + ghost1 + ghost2;
          mask = smoothstep(1.0, 0.28, r);
        }

        float luma = core + starburst + anamorph + halos;

        float isEnemy = step(vColor.g, 0.45) * step(0.6, vColor.r);
        float isEcho = step(0.7, vColor.b) * step(vColor.r, 0.45);
        vec3 baseTint = mix(vec3(0.78, 0.82, 0.88), uEnergyColor, uHasTint);

        // Controlled palette: avoids pure-white screen flashes on overlapping kills
        vec3 streakTint = mix(vec3(0.22, 0.64, 0.90), vec3(0.84, 0.88, 0.94), exp(-abs(p.y) * 65.0));
        vec3 prismCol = mix(baseTint, streakTint, clamp(anamorph * 0.55, 0.0, 1.0));
        prismCol = mix(prismCol, vec3(0.90, 0.92, 0.96), clamp(core * 0.55, 0.0, 0.55));

        vec3 echoCol = mix(vec3(0.22, 0.70, 0.92), vec3(0.76, 0.88, 0.94), clamp(core + anamorph * 0.4, 0.0, 1.0));
        vec3 enemyCol = mix(vec3(0.88, 0.14, 0.22), vec3(0.95, 0.76, 0.72), clamp(core * 0.65 + starburst * 0.3, 0.0, 1.0));
        vec3 col = mix(mix(prismCol, echoCol, isEcho), enemyCol, isEnemy);

        float alpha = clamp(luma * mask * mix(0.72, 0.55, isEcho), 0.0, 0.68);

        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createConstellationStarMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0);
        #endif
        #ifdef USE_INSTANCING
          vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        #endif
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      uniform float uTime;

      ${opticalSpectrum(0)}

      float sdHex(vec2 p, float r) {
        const vec3 k = vec3(-0.866025404, 0.5, 0.577350269);
        p = abs(p);
        p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy;
        p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
        return length(p) * sign(p.y);
      }

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float isLit = vColor.r;
        float power = vColor.g;
        float seed = vColor.b * 12.56;

        // Pure luminous white orb with wide white surface and soft borderless glow
        float whiteCore = smoothstep(0.56, 0.22, r);
        float innerBloom = exp(-r * r * 5.4);
        float outerGlow = exp(-r * r * 3.1) * (0.46 + power * 0.16 + isLit * 0.22);

        // Subtle optical lens flare & translucent hexagonal bokeh ghosts (lightweight, borderless)
        float flareAng = 0.62 + seed * 0.12 + uTime * 0.04;
        float cf = cos(flareAng), sf = sin(flareAng);
        vec2 q = vec2(p.x * cf - p.y * sf, p.x * sf + p.y * cf);
        float diagStreak = exp(-abs(q.y) * 9.5) * exp(-abs(q.x) * 2.4) * (0.18 + isLit * 0.16);
        float hex1 = smoothstep(0.03, -0.02, sdHex(q - vec2(0.46, 0.06), 0.14)) * (0.14 + isLit * 0.12);
        float hex2 = smoothstep(0.025, -0.02, sdHex(q + vec2(0.52, 0.05), 0.10)) * (0.12 + isLit * 0.10);

        float ang = atan(p.y, p.x) / 6.28318 + 0.5;
        vec3 prismHalo = mix(vec3(1.0), spectrumColor(fract(ang + seed * 0.08 + uTime * 0.05)), 0.40);
        vec3 bokehCol = mix(vec3(0.42, 0.96, 0.84), vec3(0.88, 0.65, 1.0), 0.35);
        vec3 col = mix(prismHalo, bokehCol, clamp((hex1 + hex2) * 2.2, 0.0, 0.65));
        col = mix(col, vec3(1.0), clamp(whiteCore + innerBloom * 0.86 + diagStreak * 0.6, 0.0, 1.0));

        float radialClip = smoothstep(1.0, 0.42, r);
        float alpha = clamp((whiteCore * 0.98 + innerBloom * 0.72 + outerGlow + diagStreak + hex1 + hex2) * radialClip, 0.0, 1.0);

        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createPrismaticRingMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uEnergyColor: { value: new THREE.Color(0xffffff) },
        uHasTint: { value: 0 },
      },
    ]),
    fog: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 vLocalPos;
      varying vec3 vColor;
      varying float vSeed;
      void main() {
        vLocalPos = position;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0);
        #endif
        #ifdef USE_INSTANCING
          vec2 instXZ = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
          vSeed = fract(sin(dot(instXZ, vec2(12.9898, 78.233))) * 43758.5453);
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vSeed = 0.37;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        #endif
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec3 vLocalPos;
      varying vec3 vColor;
      varying float vSeed;
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;

      ${opticalSpectrum(0)}

      float ringHash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float ringNoise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = ringHash2(i);
        float b = ringHash2(i + vec2(1.0, 0.0));
        float c = ringHash2(i + vec2(0.0, 1.0));
        float d = ringHash2(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float ringFbm2(vec2 p) {
        float v = 0.0;
        v += 0.62 * ringNoise2(p);
        v += 0.38 * ringNoise2(p * 2.13 + vec2(7.1, 3.7));
        return v;
      }

      void main() {
        float rDist = length(vLocalPos.xz);
        float ang = atan(vLocalPos.z, vLocalPos.x);
        float normAng = (ang < 0.0 ? ang + 6.2831853 : ang) / 6.2831853;
        vec2 dirXZ = normalize(vLocalPos.xz + vec2(0.0001));

        // Seamless periodic angular noise for jagged supersonic blast front (no UV seam at ±PI)
        float angN1 = ringFbm2(dirXZ * 3.6 + vec2(vSeed * 19.0, uTime * 2.0));
        float angN2 = ringNoise2(dirXZ * 9.5 + vec2(-uTime * 4.0, vSeed * 31.0));
        float jagged = (angN1 - 0.5) * 0.085 + (angN2 - 0.5) * 0.036;

        float rNorm = clamp((rDist - 0.14) / 0.86 + jagged, 0.0, 1.0);
        float lifeFade = smoothstep(0.0, 0.28, clamp(vColor.g, 0.0, 1.0));
        float extFade = clamp(vColor.b, 0.0, 1.0);
        float energy = clamp(vColor.g * vColor.b, 0.0, 1.0);

        // Surgical shockwave profile: razor leading crest + crisp ink edge + open readable interior
        float frontCrest = exp(-pow((rNorm - 0.90) * 26.0, 2.0));
        float outerInkRim = exp(-pow((rNorm - 0.95) * 32.0, 2.0));
        float vacuumTrough = exp(-pow((rNorm - 0.80) * 18.0, 2.0));
        float midWave = exp(-pow((rNorm - 0.58) * 11.5, 2.0)) * (0.20 + 0.28 * angN1);

        // Directional radial blast streaks (subtle, never blocks floor telegraphs)
        float streakField = ringNoise2(dirXZ * 11.5 + vec2(rNorm * 3.0 - uTime * 3.8, vSeed * 13.0));
        float blastStreaks = pow(clamp(streakField, 0.0, 1.0), 2.4)
          * smoothstep(0.24, 0.56, rNorm)
          * smoothstep(0.96, 0.72, rNorm) * 0.34;

        // Refined crackling electric ground veins (crisp thin arcs without strobing)
        float gBolt = abs(sin(rNorm * 13.0 + (angN1 - 0.5) * 6.4 + (angN2 - 0.5) * 2.2 - uTime * 8.5 + vSeed * 27.0));
        float arcFlicker = 0.70 + 0.30 * sin(uTime * 15.0 + vSeed * 41.0 + angN1 * 6.0);
        float gArcCore = smoothstep(0.062, 0.008, gBolt) * smoothstep(0.32, 0.76, angN2)
          * smoothstep(0.34, 0.56, rNorm) * smoothstep(0.95, 0.82, rNorm) * arcFlicker;
        float gArcCorona = exp(-gBolt * 16.0) * smoothstep(0.32, 0.56, rNorm) * smoothstep(0.96, 0.80, rNorm) * 0.28;

        float waveEnvelope = clamp(frontCrest + midWave + blastStreaks + gArcCorona, 0.0, 1.05);

        float isEchoRing = step(vColor.r, 0.12);
        float isDarkRing = step(0.26, vColor.r) * step(vColor.r, 0.36);
        float isEnemyBlast = step(0.38, vColor.r) * step(vColor.r, 0.56);
        float isVermilion = step(0.85, vColor.r);
        float isBrass = step(0.58, vColor.r) * (1.0 - isVermilion);

        float prismU = fract(rNorm * 1.45 + normAng - uTime * 0.22);
        vec3 prismCol = spectrumColor(prismU);
        vec3 whiteRing = mix(prismCol, vec3(0.98, 0.99, 1.0), frontCrest * 0.30);
        vec3 tintedRing = mix(uEnergyColor * 0.86, uEnergyColor * 1.12, frontCrest);
        vec3 playerTint = mix(whiteRing, tintedRing, uHasTint);
        vec3 echoShock = mix(vec3(0.24, 0.78, 1.0), vec3(0.84, 0.97, 1.0), frontCrest);
        vec3 darkShock = mix(vec3(0.08, 0.09, 0.13), vec3(0.52, 0.56, 0.68), frontCrest);
        vec3 enemyBlastShock = mix(vec3(0.88, 0.08, 0.22), vec3(1.0, 0.52, 0.14), frontCrest);
        vec3 goldShock = mix(vec3(0.96, 0.70, 0.12), vec3(1.0, 0.92, 0.58), frontCrest);
        vec3 vermilionShock = mix(vec3(0.95, 0.12, 0.26), vec3(1.0, 0.64, 0.20), frontCrest);

        vec3 waveTint = mix(mix(playerTint, goldShock, isBrass), vermilionShock, isVermilion);
        waveTint = mix(waveTint, darkShock, isDarkRing);
        waveTint = mix(waveTint, enemyBlastShock, isEnemyBlast);
        waveTint = mix(waveTint, echoShock, isEchoRing);

        float causticLobes = pow(abs(cos(ang * 3.0 + uTime * 1.4 + (angN1 - 0.5) * 1.8)), 8.0) * frontCrest;
        vec3 col = mix(
          waveTint,
          vec3(0.88, 0.90, 0.94),
          clamp(frontCrest * 0.12 + causticLobes * 0.16 + gArcCore * 0.42, 0.0, 0.52) * (1.0 - isEnemyBlast * 0.34) * (1.0 - isDarkRing * 0.45)
        );
        // Crisp dark architectural ink trough & scorched pressure pockets
        vec3 inkRimCol = mix(vec3(0.05, 0.055, 0.09), vec3(0.04, 0.01, 0.02), isEnemyBlast);
        float smokePocket = smoothstep(0.64, 0.90, 1.0 - angN1) * midWave * 0.48;
        col = mix(
          col,
          inkRimCol,
          clamp(vacuumTrough * mix(0.62, 0.86, max(isEnemyBlast, isDarkRing)) + outerInkRim * mix(0.68, 0.94, max(isEnemyBlast, isDarkRing)) + smokePocket, 0.0, 0.90)
        );
        col = mix(col, vec3(0.86, 0.89, 0.93), gArcCore * (isDarkRing > 0.5 ? 0.36 : 0.52));

        float edgeFade = smoothstep(0.0, 0.08, rNorm) * smoothstep(1.0, 0.93, rNorm);
        float alpha = clamp(
          ((waveEnvelope * 0.62 + vacuumTrough * 0.34 + outerInkRim * 0.44 + causticLobes * 0.18) * lifeFade * extFade
            + gArcCore * 0.46 * smoothstep(0.0, 0.20, energy))
            * edgeFade * mix(1.0, 0.52, isEchoRing),
          0.0,
          0.62
        );

        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createSphereWaveMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uEnergyColor: { value: new THREE.Color(0xffffff) },
        uHasTint: { value: 0 },
      },
    ]),
    fog: true,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 vViewNormal;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      varying vec3 vColor;
      varying float vSeed;
      uniform float uTime;

      void main() {
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0);
        #endif
        float energy = clamp(vColor.g * vColor.b, 0.0, 1.0);
        #ifdef USE_INSTANCING
          vec2 instXZ = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
          vSeed = fract(sin(dot(instXZ, vec2(12.9898, 78.233))) * 43758.5453);
        #else
          vSeed = 0.42;
        #endif

        // Subtle organic pressure ripples so the blast bubble never looks like a sterile CG sphere
        float rimPin = smoothstep(0.0, 0.24, position.y);
        float ripple = (
          sin(position.x * 7.5 + uTime * 15.0 + vSeed * 19.0) *
          cos(position.z * 7.5 - uTime * 13.0 + vSeed * 11.0) +
          0.5 * sin(position.y * 11.0 - uTime * 19.0 + vSeed * 7.0)
        ) * 0.036 * (0.35 + 0.65 * energy) * rimPin;
        vec3 displaced = position + normal * ripple;
        vLocalPos = displaced;

        #ifdef USE_INSTANCING
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(displaced, 1.0);
          vec3 n = normalize(mat3(instanceMatrix) * normal);
        #else
          vec4 mvPosition = modelViewMatrix * vec4(displaced, 1.0);
          vec3 n = normal;
        #endif
        vViewNormal = normalize(normalMatrix * n);
        vViewPos = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec3 vViewNormal;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      varying vec3 vColor;
      varying float vSeed;
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;

      ${opticalSpectrum(0)}

      float domeHash3(vec3 p) {
        return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453123);
      }

      float domeNoise3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        vec3 u = f * f * (3.0 - 2.0 * f);
        float n000 = domeHash3(i);
        float n100 = domeHash3(i + vec3(1.0, 0.0, 0.0));
        float n010 = domeHash3(i + vec3(0.0, 1.0, 0.0));
        float n110 = domeHash3(i + vec3(1.0, 1.0, 0.0));
        float n001 = domeHash3(i + vec3(0.0, 0.0, 1.0));
        float n101 = domeHash3(i + vec3(1.0, 0.0, 1.0));
        float n011 = domeHash3(i + vec3(0.0, 1.0, 1.0));
        float n111 = domeHash3(i + vec3(1.0, 1.0, 1.0));
        float nx00 = mix(n000, n100, u.x);
        float nx10 = mix(n010, n110, u.x);
        float nx01 = mix(n001, n101, u.x);
        float nx11 = mix(n011, n111, u.x);
        return mix(mix(nx00, nx10, u.y), mix(nx01, nx11, u.y), u.z);
      }

      float domeFbm3(vec3 p) {
        float v = 0.0;
        v += 0.64 * domeNoise3(p);
        v += 0.36 * domeNoise3(p * 2.17 + vec3(5.3, 1.9, 8.7));
        return v;
      }

      void main() {
        float energy = clamp(vColor.g * vColor.b, 0.0, 1.0);
        float lifeFade = smoothstep(0.0, 0.42, energy);
        float age = 1.0 - energy;

        vec3 pDir = normalize(vLocalPos + vec3(0.0001));
        vec3 viewDir = normalize(vViewPos);
        float ndotv = clamp(abs(dot(normalize(vViewNormal), viewDir)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 1.95);
        float interiorClear = smoothstep(0.16, 0.78, 1.0 - ndotv);
        float outerDarkEdge = smoothstep(0.76, 0.96, 1.0 - ndotv);
        float baseSoft = smoothstep(0.0, 0.10, vLocalPos.y);
        float elev = clamp(pDir.y, 0.0, 1.0);
        float theta = atan(pDir.z, pDir.x + 0.0002);

        // Turbulent 3D blast plasma & dark shock rifts focused on rim/flanks so interior stays readable
        float n1 = domeFbm3(pDir * 3.8 + vec3(vSeed * 19.0, -uTime * 2.8 - age * 2.2, vSeed * 9.0));
        float n2 = domeNoise3(pDir * 8.6 + vec3(-uTime * 4.2, vSeed * 27.0, uTime * 3.6));
        float plasmaWisp = smoothstep(0.28, 0.86, n1 * 0.66 + n2 * 0.34);
        float darkRifts = smoothstep(0.60, 0.92, 1.0 - abs(n1 - 0.47) * 2.45) * (0.35 + 0.65 * interiorClear);
        float groundCollar = exp(-pow((elev - 0.10 - (n1 - 0.5) * 0.07) * 16.0, 2.0));

        // Razor-thin surface electric discharges (smooth organic flicker, no harsh whiteout strobing)
        float apexMask = smoothstep(0.985, 0.68, elev);
        float boltCoordA = sin(theta * 5.0 + (n1 - 0.5) * 5.2 + (n2 - 0.5) * 2.2 + vSeed * 31.0 + uTime * 6.4);
        float boltDistA = abs(boltCoordA);
        float flickerA = 0.64 + 0.36 * sin(uTime * 14.0 + vSeed * 43.0 + theta * 2.0);
        float arcCoreA = smoothstep(0.062, 0.008, boltDistA) * flickerA * apexMask;
        float arcCoronaA = exp(-boltDistA * 15.0) * flickerA * apexMask;

        float diagAngle = atan(pDir.y * 0.86 + pDir.z * 0.51, pDir.x * 0.86 - pDir.z * 0.51 + 0.0002);
        float boltCoordB = sin(diagAngle * 6.0 + (n2 - 0.5) * 5.2 - uTime * 8.4 + vSeed * 17.0);
        float boltDistB = abs(boltCoordB);
        float flickerB = 0.62 + 0.38 * cos(uTime * 17.0 + vSeed * 19.0 + diagAngle * 3.0);
        float arcCoreB = smoothstep(0.056, 0.007, boltDistB) * flickerB * smoothstep(0.06, 0.38, elev);
        float arcCoronaB = exp(-boltDistB * 16.0) * flickerB * smoothstep(0.04, 0.34, elev);

        float rimSnap = groundCollar * smoothstep(0.42, 0.86, n2);
        float elecMask = mix(0.48, 1.0, interiorClear);
        float arcCore = clamp((arcCoreA + arcCoreB * 0.90 + rimSnap * 0.65) * elecMask, 0.0, 1.0);
        float arcCorona = clamp((arcCoronaA * 0.65 + arcCoronaB * 0.55 + groundCollar * 0.38) * elecMask, 0.0, 1.0);

        // Exact palette parity with ground shockwaves (including dark obsidian)
        float isEchoDome = step(vColor.r, 0.12);
        float isDarkDome = step(0.26, vColor.r) * step(vColor.r, 0.36);
        float isEnemyDome = step(0.38, vColor.r) * step(vColor.r, 0.56);
        float isVermilionDome = step(0.85, vColor.r);
        float isBrassDome = step(0.58, vColor.r) * (1.0 - isVermilionDome);

        float specU = fract(ndotv * 1.25 + elev * 0.55 + n1 * 0.25 + uTime * 0.22);
        vec3 prismDome = mix(vec3(0.88, 0.93, 1.0), spectrumColor(specU), 0.72 * clamp(fresnel + plasmaWisp * 0.35, 0.0, 1.0));
        vec3 playerBase = mix(prismDome, uEnergyColor * 1.06, uHasTint);
        vec3 echoDome = mix(vec3(0.24, 0.78, 1.0), vec3(0.84, 0.97, 1.0), fresnel);
        vec3 darkDome = mix(vec3(0.08, 0.09, 0.13), vec3(0.52, 0.56, 0.68), fresnel);
        vec3 enemyDome = mix(vec3(0.88, 0.08, 0.22), vec3(1.0, 0.52, 0.14), clamp(fresnel * 0.55 + plasmaWisp * 0.45, 0.0, 1.0));
        vec3 brassDome = mix(vec3(0.96, 0.70, 0.12), vec3(1.0, 0.92, 0.58), fresnel);
        vec3 vermilionDome = mix(vec3(0.95, 0.12, 0.26), vec3(1.0, 0.64, 0.18), clamp(fresnel * 0.6 + plasmaWisp * 0.35, 0.0, 1.0));

        vec3 baseCol = mix(mix(playerBase, brassDome, isBrassDome), vermilionDome, isVermilionDome);
        baseCol = mix(baseCol, darkDome, isDarkDome);
        baseCol = mix(baseCol, enemyDome, isEnemyDome);
        baseCol = mix(baseCol, echoDome, isEchoDome);

        vec3 col = baseCol * (0.68 + 0.28 * plasmaWisp);
        col += baseCol * arcCorona * 0.42;
        col = mix(col, vec3(0.88, 0.90, 0.94), clamp(fresnel * 0.10 * plasmaWisp + arcCore * 0.44, 0.0, 0.48) * (1.0 - isEnemyDome * 0.24));

        // Crisp dark architectural ink rifts & outer contour so plasma & lightning read without obscuring enemies
        vec3 inkCol = mix(vec3(0.05, 0.055, 0.09), vec3(0.03, 0.01, 0.02), isEnemyDome);
        float inkWeight = clamp(
          outerDarkEdge * mix(0.62, 0.90, max(isEnemyDome, isDarkDome)) + darkRifts * (0.36 * (1.0 - arcCore)),
          0.0,
          0.90
        );
        col = mix(col, inkCol, inkWeight);
        col = mix(col, vec3(0.99, 0.99, 0.98), arcCore * 0.82);

        // Hollow center (near-invisible face-on, vivid architectural rim + crisp electric veins)
        float membraneAlpha = (0.012 + fresnel * 0.36 * (0.38 + 0.62 * plasmaWisp) + darkRifts * 0.14 + outerDarkEdge * 0.20) * lifeFade;
        float elecAlpha = (arcCore * 0.68 + arcCorona * 0.24) * smoothstep(0.0, 0.20, energy);
        float alpha = clamp((membraneAlpha + elecAlpha) * baseSoft * mix(1.0, 0.62, isEchoDome), 0.0, 0.46);

        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createPerlinFogOverlayMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCamOffset: { value: new THREE.Vector2(0, 0) },
      uDensity: { value: 0 },
      uFogReveal: { value: 0 },
      uNoiseScale: { value: 0.055 },
      uWindSpeed: { value: 1.0 },
      uDetail: { value: 0.35 },
      uMinAlpha: { value: 0.0 },
      uMaxAlpha: { value: 0.54 },
      uFogColor: { value: new THREE.Color(0xdad4c6) },
      uLowQuality: { value: 0.0 },
      tFogNoise: { value: null },
      uUseBakedFog: { value: 0.0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vWorldXZ;
      uniform vec2 uCamOffset;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldXZ = worldPos.xz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      varying vec2 vWorldXZ;
      uniform float uTime;
      uniform vec2 uCamOffset;
      uniform float uDensity;
      uniform float uFogReveal;
      uniform float uNoiseScale;
      uniform float uWindSpeed;
      uniform float uDetail;
      uniform float uMinAlpha;
      uniform float uMaxAlpha;
      uniform vec3 uFogColor;
      uniform float uLowQuality;
      uniform sampler2D tFogNoise;
      uniform float uUseBakedFog;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.54;
        for (int i = 0; i < 3; i++) {
          v += a * noise2(p);
          p = p * 2.08 + vec2(13.4, 7.1);
          a *= 0.5;
        }
        return v;
      }

      float fbmFast(vec2 p) {
        return 0.66 * noise2(p) + 0.34 * noise2(p * 2.08 + vec2(13.4, 7.1));
      }

      void main() {
        if (uDensity <= 0.001 || uFogReveal <= 0.001) discard;
        float wt = uTime * uWindSpeed;
        vec2 baseUv = vWorldXZ * uNoiseScale;
        float fineGrain;
        float n;
        float macroBank;
        if (uUseBakedFog > 0.5) {
          vec2 tUv1 = baseUv * 0.19 + vec2(wt * 0.032, -wt * 0.021);
          vec2 tUv2 = baseUv * 0.42 + vec2(-wt * 0.024, wt * 0.029);
          vec3 s1 = texture2D(tFogNoise, tUv1).rgb;
          vec3 s2 = texture2D(tFogNoise, tUv2).rgb;
          fineGrain = s2.g;
          n = s1.r * 0.56 + s2.r * 0.26 + fineGrain * 0.18;
          macroBank = texture2D(tFogNoise, baseUv * 0.09 + vec2(wt * 0.016, -wt * 0.011)).r;
        } else if (uLowQuality > 0.5) {
          vec2 uvFast = baseUv + vec2(wt * 0.17, -wt * 0.11);
          fineGrain = noise2(vWorldXZ * (uNoiseScale * 3.6) + vec2(wt * 0.32, -wt * 0.22));
          n = fbmFast(uvFast) * 0.78 + fineGrain * 0.22;
          macroBank = fbmFast(vWorldXZ * (uNoiseScale * 0.46) + vec2(wt * 0.085, -wt * 0.055));
        } else {
          // Optimized 3-octave domain-warped wind streams (2.4x fewer noise taps, identical silhouette)
          float warpVal = fbmFast(baseUv * 0.78 + vec2(wt * 0.11, -wt * 0.07));
          vec2 warp = vec2(warpVal, warpVal * 0.85 - 0.15);
          vec2 uv1 = baseUv + (warp - 0.5) * 1.2 + vec2(wt * 0.19, -wt * 0.12);
          vec2 uv2 = baseUv * 1.85 - (warp - 0.5) * 0.6 + vec2(-wt * 0.14, wt * 0.16);
          fineGrain = noise2(vWorldXZ * (uNoiseScale * 5.4) + vec2(wt * 0.42, -wt * 0.30));
          n = fbm(uv1) * 0.60 + fbmFast(uv2) * 0.28 + fineGrain * (0.12 + uDetail * 0.20);
          macroBank = fbmFast(vWorldXZ * (uNoiseScale * 0.46) + vec2(wt * 0.085, -wt * 0.055));
        }
        float distCenter = length(vWorldXZ - uCamOffset);
        float innerR = mix(34.0, 9.5, uFogReveal);
        float outerR = mix(54.0, 21.0, uFogReveal);
        float playerClear = smoothstep(innerR, outerR, distCenter);
        float useRange = step(0.001, uMinAlpha);
        float cloud = smoothstep(mix(0.45, 0.32, useRange), mix(0.84, 0.74, useRange), n);
        float wispBreakup = mix(1.0, mix(0.62, 0.84, useRange) + mix(0.38, 0.16, useRange) * fineGrain, uDetail);
        float shaped = clamp(cloud * wispBreakup, 0.0, 1.0);

        // Soft ambient mist banks capped for guaranteed enemy & projectile legibility
        float bankSurge = smoothstep(0.46, 0.74, macroBank);
        float desertShaped = clamp(max(shaped, bankSurge * 0.72), 0.0, 1.0);

        float legacyAlpha = shaped * uDensity * mix(0.06 * uFogReveal, 0.56, playerClear);
        float rangedAlpha = mix(uMinAlpha * 0.55, min(uMaxAlpha, 0.50), desertShaped) * uFogReveal;
        float clearFactor = mix(mix(0.14, 0.32, bankSurge), 1.0, playerClear);
        float desertAlpha = mix(uMinAlpha * 0.35 * uFogReveal, rangedAlpha, clearFactor);
        float alpha = mix(legacyAlpha, desertAlpha, useRange);
        gl_FragColor = vec4(uFogColor, clamp(alpha, 0.0, min(uMaxAlpha, 0.50)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createPostDistortionMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: null },
      uTime: { value: 0 },
      uPulse: { value: 0 },
      uAspect: { value: 1 },
      uChronos: { value: 0 },
      uWhiteFlash: { value: 0 },
      uGrain: { value: 0 },
      uAstigmatism: { value: 1.0 },
      uSandevistan: { value: 0 },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D tDiffuse;
      uniform float uTime;
      uniform float uPulse;
      uniform float uAspect;
      uniform float uChronos;
      uniform float uWhiteFlash;
      uniform float uGrain;
      uniform float uAstigmatism;
      uniform float uSandevistan;

      void main() {
        vec2 centered = vUv - 0.5;
        vec2 aspectCorr = vec2(centered.x * uAspect, centered.y);
        float dist = length(aspectCorr);
        vec2 dir = dist > 0.0001 ? centered / dist : vec2(0.0);

        float wave = sin(dist * 26.0 - uTime * 17.0) * uPulse * 0.004 * smoothstep(0.18, 0.65, dist);
        vec2 baseUv = clamp(vUv + dir * wave, 0.001, 0.999);

        vec3 col;
        if (uPulse < 0.001 && uSandevistan < 0.005) {
          col = texture2D(tDiffuse, baseUv).rgb;
        } else {
          float ca = uPulse * 0.0015 * smoothstep(0.24, 0.78, dist);
          vec2 sandeCa = vec2(0.0);
          if (uSandevistan > 0.005) {
            float jitter = sin(vUv.y * 44.0 + uTime * 32.0) * 0.0018;
            sandeCa = (dir * (0.002 + 0.0082 * smoothstep(0.08, 0.82, dist)) + vec2(jitter, 0.0)) * uSandevistan;
          }
          vec2 totalCa = dir * ca + sandeCa;
          vec2 rUv = clamp(baseUv + totalCa, 0.001, 0.999);
          vec2 bUv = clamp(baseUv - totalCa, 0.001, 0.999);

          float r = texture2D(tDiffuse, rUv).r;
          float g = texture2D(tDiffuse, baseUv).g;
          float b = texture2D(tDiffuse, bUv).b;
          col = vec3(r, g, b);
        }

        // Streamlined 4-tap optical lens flare streaks & horizontal anamorphic glare (2.5x faster than 10-tap)
        if (uAstigmatism > 0.001) {
          float safeAspect = max(0.5, uAspect);
          vec2 astigStep = vec2(0.84 / safeAspect, 0.54) * 0.0052 * uAstigmatism;
          vec2 anamorphStep = vec2(1.0 / safeAspect, 0.0) * 0.0135 * uAstigmatism;

          vec3 sP = texture2D(tDiffuse, clamp(baseUv + astigStep, 0.001, 0.999)).rgb;
          vec3 sN = texture2D(tDiffuse, clamp(baseUv - astigStep, 0.001, 0.999)).rgb;
          vec3 aP = texture2D(tDiffuse, clamp(baseUv + anamorphStep, 0.001, 0.999)).rgb;
          vec3 aN = texture2D(tDiffuse, clamp(baseUv - anamorphStep, 0.001, 0.999)).rgb;

          vec3 gP = sP * smoothstep(0.95, 1.0, max(sP.r, max(sP.g, sP.b)));
          vec3 gN = sN * smoothstep(0.95, 1.0, max(sN.r, max(sN.g, sN.b)));
          vec3 gaP = aP * smoothstep(0.94, 1.0, max(aP.r, max(aP.g, aP.b)));
          vec3 gaN = aN * smoothstep(0.94, 1.0, max(aN.r, max(aN.g, aN.b)));

          vec3 streakHalo = (gP + gN) * 0.16;
          vec3 anamorphStreak = (gaP + gaN) * 0.14 * vec3(0.35, 0.72, 0.95);

          col = min(vec3(1.0), col + (streakHalo + anamorphStreak) * (1.0 - col * 0.88) * 0.18);
        }

        // Subtle cool desaturated cyan time-freeze atmosphere & edge vignette during Chronos Stasis
        if (uChronos > 0.005) {
          float luma = dot(col, vec3(0.299, 0.587, 0.114));
          vec3 cooled = mix(col, vec3(luma) * vec3(0.86, 0.97, 1.08), uChronos * 0.36);
          float vig = smoothstep(0.38, 0.92, dist) * uChronos;
          col = mix(cooled, vec3(0.06, 0.62, 0.78), vig * 0.24);
        }

        // Refined Shift prismatic dilation post-FX (slightly toned down for cleaner readability)
        if (uSandevistan > 0.005) {
          float sLuma = dot(col, vec3(0.299, 0.587, 0.114));
          float specPhase = fract(dist * 0.85 - uTime * 0.58 + vUv.y * 0.25);
          vec3 sandeSpectrum = 0.5 + 0.5 * cos(6.28318 * (specPhase + vec3(0.0, 0.33, 0.67)));
          vec3 neonGrade = mix(
            vec3(0.06, 0.94, 0.80),
            vec3(0.94, 0.20, 0.58),
            smoothstep(0.2, 0.85, sin(uTime * 3.8 + dist * 6.0) * 0.5 + 0.5)
          );
          vec3 psychTint = mix(sandeSpectrum, neonGrade, 0.45);
          float edgeWeight = smoothstep(0.22, 0.90, dist);
          float scanBar = step(0.62, fract(vUv.y * 140.0 - uTime * 18.0)) * 0.065 * edgeWeight;
          float rw = max(0.0, sin(dist * 28.0 - uTime * 14.0));
          float rw2 = rw * rw;
          float ringWave = rw2 * rw2 * rw2 * 0.13 * edgeWeight;
          vec3 shifted = mix(
            col,
            col * (0.82 + psychTint * 0.62) + psychTint * (0.07 + sLuma * 0.14),
            uSandevistan * (0.14 + 0.34 * edgeWeight)
          );
          col = clamp(shifted + psychTint * (ringWave + scanBar) * uSandevistan, 0.0, 1.0);
        }

        if (uWhiteFlash > 0.001) {
          col = mix(col, vec3(1.0), clamp(uWhiteFlash, 0.0, 1.0));
        }

        // Animated 35mm cinema film grain (active during the opening cinematic)
        if (uGrain > 0.001) {
          float gSeed = dot(
            gl_FragCoord.xy + vec2(fract(uTime * 19.31) * 113.0, fract(uTime * 27.73) * 97.0),
            vec2(12.9898, 78.233)
          );
          float grain = fract(sin(gSeed) * 43758.5453) - 0.5;
          float luma = dot(col, vec3(0.299, 0.587, 0.114));
          float grainEnv = mix(0.95, 0.35, clamp(luma * luma, 0.0, 1.0));
          col = clamp(col + grain * uGrain * grainEnv, 0.0, 1.0);
        }

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createEnemyProjWakeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    fog: false,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec3 vColor;
      varying float vLocalZ;
      varying float vCoreDist;

      void main() {
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0);
        #endif
        vLocalZ = clamp(position.z + 0.5, 0.0, 1.0);
        vCoreDist = length(position.xy);

        #ifdef USE_INSTANCING
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        #endif
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vLocalZ;
      varying float vCoreDist;
      uniform float uTime;

      void main() {
        float tailFade = pow(vLocalZ, 1.75);
        float headTaper = smoothstep(1.0, 0.78, vLocalZ);
        float pulse = 0.88 + 0.12 * sin(vLocalZ * 16.0 - uTime * 24.0);
        float coreGlow = smoothstep(0.28, 0.0, vCoreDist);
        vec3 col = mix(vColor, vec3(1.0), 0.36 * coreGlow + 0.42 * smoothstep(0.58, 1.0, vLocalZ));
        float alpha = clamp(tailFade * (0.38 + 0.62 * headTaper) * pulse * 0.74, 0.0, 0.86);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

interface OutlinedInstancedPool {
  main: THREE.InstancedMesh;
  outline: THREE.InstancedMesh;
}

export class MonolithSceneRenderer {
  readonly isSoftwareGl: boolean;
  readonly hasStencil: boolean;
  readonly safeMode: boolean;
  readonly gpuRendererString: string;
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.OrthographicCamera;
  public screenShakeEnabled = true;
  public seasonalDecorEnabled = true;
  private activeFloorLuminance = 0.75;
  private orbitDimActive = false;
  public cameraMode: DynamicCameraMode = 'dynamic';
  public lastContextLostReason = '';

  private qualityPreset: GraphicsQualityPreset = 'high';
  private qualityConfig: GraphicsQualityConfig = GRAPHICS_QUALITY_CONFIGS.high;
  // Smooth continuous visual quality transition state (eliminates mid-frame resize/shader-recompile flicker)
  private smoothDpr = 1;
  private targetDpr = 1;
  private dprStepCooldown = 0;
  private frameCount = 0;
  private fpsSampleTime = 0;
  private lastPresentMs = 0;
  private measuredFps = 60;
  private measuredFrameMs = 16.6;
  private mapStyleDecorLastRebuildTime = -999;
  private mapStyleDecorLastCellKey = '';
  private mapStyleAmbientColorStyleId = '';
  private shadowSkipCounter = 0;
  private lastShadowCamX = 0;
  private lastShadowCamZ = 0;
  private smoothShadowFactor = 1;
  private smoothFogQualityFactor = 1;
  private smoothAstigmatismFactor = 1;
  private smoothEnemyOutlineFactor = 1;
  private smoothShardOutlineFactor = 1;
  private lastFrustumHalfH = -1;
  private lastFrustumW = -1;
  private lastFrustumH = -1;
  private lastPlinthX = Number.NaN;
  private lastPlinthZ = Number.NaN;
  private lastPlinthArena: SpawnArenaId | '' = '';
  private lastPlinthSeed = -1;
  private lastPlinthCull = false;
  private plinthCacheDirty = true;
  private lastGpuRenderMs = 0;

  private bootStage = 0;
  private precompiledShaders = false;
  private bakedFlareTex: THREE.Texture | null = null;
  private bakedFogNoiseTex: THREE.DataTexture | null = null;
  private floorTexCache = new Map<string, THREE.CanvasTexture>();
  private lastEnergyColorArgs: {
    energyColorId: EnergyColorId;
    tesseractColorId?: TesseractColorId;
    enchantColorId?: EnchantmentColorId;
    enchantEnabled?: boolean;
  } | null = null;
  private lastEnergyColorKey = '';
  private cachedViewportW = 1280;
  private cachedViewportH = 720;
  private isStandaloneIOS = false;
  private lastSmoothingWallMs = 0;
  private benchmarkingFpsSuppress = false;
  private sharedStrutGeo!: THREE.BoxGeometry;
  private sharedJointGeo!: THREE.BoxGeometry;
  private sharedPlayerShadowGeo!: THREE.PlaneGeometry;
  private sharedContactShadowMat!: THREE.MeshBasicMaterial;
  private sharedHollowShadowMat!: THREE.MeshBasicMaterial;

  private container: HTMLElement;
  private keyLight: THREE.DirectionalLight;
  private floorMesh: THREE.Mesh;
  private floorTex: THREE.CanvasTexture;
  private shadowTex: THREE.CanvasTexture;
  private hollowShadowTex: THREE.CanvasTexture;
  private toonGradient: THREE.DataTexture;
  private outlineMat: THREE.MeshBasicMaterial;

  // Post-process chromatic distortion & ripple target (Hardware GPU)
  private focusVisuals: FocusVisuals | null = null;
  private solarBeamVisuals: SolarBeamVisuals | null = null;
  private kaleideodVisuals: KaleideodVisuals | null = null;
  private barrier3dVisuals: Barrier3DVisuals | null = null;
  private rtScene: THREE.WebGLRenderTarget | null = null;
  private postScene: THREE.Scene | null = null;
  private postCamera: THREE.OrthographicCamera | null = null;
  private postMat: THREE.ShaderMaterial | null = null;

  private hemiLight!: THREE.HemisphereLight;
  private pillarPool: OutlinedInstancedPool;
  private spirePool: OutlinedInstancedPool;
  private anchorPool: OutlinedInstancedPool;
  private tetraPropPool: OutlinedInstancedPool;
  private torusPropPool: OutlinedInstancedPool;
  private hourglassPropPool: OutlinedInstancedPool;
  private anchorMat: THREE.MeshToonMaterial;

  // Arena-specific pools, procedural floor holes & fog layer
  private tallColumnPool: OutlinedInstancedPool;
  private tallColumnFadePool: THREE.InstancedMesh;
  private solidPyramidPool: OutlinedInstancedPool;
  private solidTorusPool: OutlinedInstancedPool;
  private solidOctaPool: OutlinedInstancedPool;
  private floorHoleUniforms: FloorHoleUniforms = {
    uHolesEnabled: { value: 0 },
    uHoleOffset: { value: new THREE.Vector2(0, 0) },
    uHoleTime: { value: 0 },
    uFloorDetail: { value: 1 },
    uGlitchIntensity: { value: 0 },
  };
  private fogOverlayMesh: THREE.Mesh;
  private fogOverlayMat: THREE.ShaderMaterial;
  private abyssLight: THREE.PointLight;
  private tesseractEnergyLight: THREE.PointLight;
  private tesseractLightHalo: THREE.Mesh;
  private tesseractLightHaloMat: THREE.ShaderMaterial;

  // Craters, Barriers, Monolith Ground Fissures, Locked Constellation Spheres & 0 HP Tesseract Death Spikes
  private craterPool!: THREE.InstancedMesh;
  private barrierPool!: OutlinedInstancedPool;
  private monolithCrackPool!: THREE.InstancedMesh;
  private lockedSpherePool!: OutlinedInstancedPool;
  private weaponPlinthPool!: OutlinedInstancedPool;
  private weaponPylonSpirePool!: OutlinedInstancedPool;
  private weaponPylonHaloPool!: THREE.InstancedMesh;
  private weaponCrystalPool!: OutlinedInstancedPool;
  private deathSpikePool!: THREE.InstancedMesh;
  private lobbySanctuaryGroup: THREE.Group | null = null;
  private lobbyBifrostBeamGroup: THREE.Group | null = null;
  private lobbySanctuaryRingMat: THREE.MeshBasicMaterial | null = null;
  private lobbyBifrostLayers: THREE.Mesh[] = [];
  private lobbyBifrostShockRing: THREE.Mesh | null = null;
  private lobbyBifrostBurstSmooth = 0;

  // Hollow Wireframe-Border 4D Tesseract Player + X-Ray Occlusion Silhouette + Enchantment Aura
  private tesseractGroup: THREE.Group;
  private tesseractEdgeInst: THREE.InstancedMesh;
  private tesseractInnerEdgeInst: THREE.InstancedMesh;
  private tesseractJointInst: THREE.InstancedMesh;
  private tesseractXrayInst: THREE.InstancedMesh;
  private tesseractXrayJointInst: THREE.InstancedMesh;
  private tesseractXrayHaloMesh: THREE.Mesh;
  private tesseractEnchantAuraInst: THREE.InstancedMesh;
  private tesseractEdgeMat: THREE.MeshPhysicalMaterial;
  private tesseractEnchantUniforms = {
    uEnchantActive: { value: 0 },
    uEnchantTime: { value: 0 },
    uEnchantColor: { value: new THREE.Color(0xa855f7) },
    uEnchantRainbow: { value: 0 },
    uEnchantIsBiColor: { value: 0 },
    uEnchantSecondaryColor: { value: new THREE.Color(0xffffff) },
    uEnchantPattern: { value: 0 },
  };
  private tesseractEnchantAuraMat: THREE.ShaderMaterial;
  private tesseractEnvMap: THREE.Texture | null = null;
  private tesseractInnerMat: THREE.MeshBasicMaterial;
  private tesseractXrayMat: THREE.ShaderMaterial;
  private tesseractXrayHaloMat: THREE.ShaderMaterial;
  private tesseractShadowMesh: THREE.Mesh;
  private projected4D: THREE.Vector3[] = Array.from({ length: 16 }, () => new THREE.Vector3());

  // Player-tinted attack materials (never tint enemies!)
  private playerLanceMat!: THREE.MeshToonMaterial;
  private playerScytheMat!: THREE.MeshPhysicalMaterial;
  private scytheOutlineMat!: THREE.MeshBasicMaterial;
  private playerDiscMat!: THREE.MeshToonMaterial;
  private playerOrbitMat!: THREE.MeshToonMaterial;
  private playerFamiliarMat!: THREE.MeshToonMaterial;
  private playerFamiliarBoltMat!: THREE.MeshBasicMaterial;
  private playerPylonMat!: THREE.MeshToonMaterial;
  private playerPylonOrbMat!: THREE.MeshBasicMaterial;

  // Architectural 4D Colored Mini-Tesseract Powerups (9 distinct bonus Tesseracts)
  private relicEdgeInst!: THREE.InstancedMesh;
  private relicCoreInst!: THREE.InstancedMesh;
  private relicHaloInst!: THREE.InstancedMesh;
  private relicColoredMat!: THREE.MeshBasicMaterial;
  private relicHaloMat!: THREE.MeshBasicMaterial;
  private relicProjected4D: THREE.Vector3[] = Array.from(
    { length: 16 },
    () => new THREE.Vector3()
  );

  // Translucent 4D Mirror Clone (True Full-Scale Player Tesseract Double)
  private cloneGroup!: THREE.Group;
  private cloneEdgeInst!: THREE.InstancedMesh;
  private cloneInnerEdgeInst!: THREE.InstancedMesh;
  private cloneJointInst!: THREE.InstancedMesh;
  private cloneShadowMesh!: THREE.Mesh;
  private cloneEdgeMat!: THREE.MeshStandardMaterial;
  private cloneInnerMat!: THREE.MeshBasicMaterial;
  private cloneProjected4D: THREE.Vector3[] = Array.from(
    { length: 16 },
    () => new THREE.Vector3()
  );

  // Dynamic Recycled Composite Boss Rig Pool (supports all 15 Arena Colossi & multi-boss fights)
  private bossLightMat!: THREE.MeshToonMaterial;
  private bossRigPool: BossRigInstance[] = [];

  private bossWhiteMat!: THREE.MeshToonMaterial;
  private bossBodyMat!: THREE.MeshToonMaterial;
  private bossFractureUniform = { value: 0 };
  private bossGlitchUniform = { value: 0 };
  private fractureTimeUniform = { value: 0 };
  private bossAccentMat: THREE.MeshBasicMaterial;

  // Instanced Pools with Inverted Hulls, HP Fracture & Glitch Scanline Buffers
  private enemyPools!: Record<StandardEnemyKind, OutlinedInstancedPool>;
  private enemyFractureAttrs!: Record<StandardEnemyKind, THREE.InstancedBufferAttribute>;
  private enemyGlitchAttrs!: Record<StandardEnemyKind, THREE.InstancedBufferAttribute>;
  private chimeraCrownPools!: Record<ChimeraCrownKind, OutlinedInstancedPool>;
  private chimeraCrownCounts: Record<ChimeraCrownKind, number> = {
    torus: 0,
    halo: 0,
    crown: 0,
    blades: 0,
  };
  private shadowPool!: THREE.InstancedMesh;
  private dropShadowPool!: THREE.InstancedMesh;
  private lancePool!: OutlinedInstancedPool;
  private lanceTrailPool!: THREE.InstancedMesh;
  private cubePool!: OutlinedInstancedPool;
  private cubeTrailPool!: THREE.InstancedMesh;
  private scythePool!: OutlinedInstancedPool;
  private scytheGhostPool!: THREE.InstancedMesh;
  private scytheSlashPool!: THREE.InstancedMesh;
  private whipPool!: THREE.InstancedMesh;
  private whipScarGroundPool!: THREE.InstancedMesh;
  private whipScarLightPool!: THREE.InstancedMesh;
  private pendulumBreachGroundPool!: THREE.InstancedMesh;
  private pendulumBreachSlashPool!: THREE.InstancedMesh;
  private trailTilePool!: THREE.InstancedMesh;
  private trailMetaAttr!: THREE.InstancedBufferAttribute;
  private trailGroundRibbonSlots: Array<{
    mesh: THREE.Mesh;
    geo: THREE.BufferGeometry;
    posAttr: THREE.BufferAttribute;
    uvAttr: THREE.BufferAttribute;
    stateAttr: THREE.BufferAttribute;
  }> = [];
  private trailCurtainRibbonSlots: Array<{
    mesh: THREE.Mesh;
    geo: THREE.BufferGeometry;
    posAttr: THREE.BufferAttribute;
    uvAttr: THREE.BufferAttribute;
    stateAttr: THREE.BufferAttribute;
  }> = [];
  private trailGroundMat: THREE.ShaderMaterial;
  private trailCurtainMat!: THREE.ShaderMaterial;
  private trailNodeBuffer: Array<{
    x: number;
    z: number;
    lifeRatio: number;
    age: number;
    mode: number;
    cap: number;
    pathU: number;
    radius: number;
  }> = Array.from({ length: 320 }, () => ({
    x: 0,
    z: 0,
    lifeRatio: 0,
    age: 0,
    mode: 0,
    cap: 0,
    pathU: 0,
    radius: 0,
  }));
  private trailChainBuckets: [ActiveZone[], ActiveZone[], ActiveZone[]] = [[], [], []];
  private discPool!: OutlinedInstancedPool;
  private starBoomerangPool!: OutlinedInstancedPool;
  private starMeteorFirePool!: THREE.InstancedMesh;
  private starMeteorFireMat!: THREE.ShaderMaterial;
  private tesseractMinePool!: OutlinedInstancedPool;
  private mortarPool!: OutlinedInstancedPool;
  private starBoomerangMat!: THREE.MeshToonMaterial;
  private tesseractMineMat!: THREE.MeshToonMaterial;
  private enemyOrbPool!: OutlinedInstancedPool;
  private enemyOrbCorePool!: THREE.InstancedMesh;
  private enemyLobPool!: OutlinedInstancedPool;
  private enemyArrowPool!: OutlinedInstancedPool;
  private enemyProjTrailPool!: THREE.InstancedMesh;
  private enemyProjWakeMat!: THREE.ShaderMaterial;
  private enemyChargeMotePool!: THREE.InstancedMesh;
  private modifierAuraRingPool!: THREE.InstancedMesh;
  private aegisDomeMesh!: THREE.Group;
  private aegisDomeMat!: THREE.MeshBasicMaterial;
  private aegisOuterCage!: THREE.LineSegments;
  private aegisInnerCage!: THREE.LineSegments;
  private aegisFloorFrame!: THREE.LineSegments;
  private aegisOuterCageMat!: THREE.LineBasicMaterial;
  private aegisInnerCageMat!: THREE.LineBasicMaterial;
  private aegisFloorMat!: THREE.LineBasicMaterial;
  private colossusFrameGroup!: THREE.Group;
  private colossusOuterRing!: THREE.LineSegments;
  private colossusInnerRing!: THREE.LineSegments;
  private colossusOuterMat!: THREE.LineBasicMaterial;
  private colossusInnerMat!: THREE.LineBasicMaterial;
  private singularityMonoliths: Array<{
    group: THREE.Group;
    core: THREE.Mesh;
    cageA: THREE.LineSegments;
    cageB: THREE.LineSegments;
    floorOuter: THREE.LineSegments;
    floorInner: THREE.LineSegments;
    floorInnerMat: THREE.LineBasicMaterial;
  }> = [];
  private orbitPool!: OutlinedInstancedPool;
  private familiarPool!: OutlinedInstancedPool;
  private familiarBoltPool!: OutlinedInstancedPool;
  private crystalPool!: OutlinedInstancedPool;
  private shardPools!: Record<ShardShape, OutlinedInstancedPool>;
  private pylonPools!: OutlinedInstancedPool[];
  private pylonOrbPool!: THREE.InstancedMesh;
  private vortexCorePool!: OutlinedInstancedPool;
  private vortexRingPool!: THREE.InstancedMesh;
  private shieldRingMesh!: THREE.Mesh;
  private shieldAegisInst: THREE.InstancedMesh;
  private shieldAegisJointInst: THREE.InstancedMesh;
  private shieldAegisMat: THREE.MeshPhysicalMaterial;

  private liquidMat!: THREE.MeshBasicMaterial;
  private beamShaderMat!: THREE.ShaderMaterial;
  private lanceTrailMat!: THREE.ShaderMaterial;
  private cubeTrailMat!: THREE.ShaderMaterial;
  private scytheGhostMat!: THREE.ShaderMaterial;
  private scytheSlashMat!: THREE.ShaderMaterial;
  private whipSlashMat!: THREE.ShaderMaterial;
  private whipScarGroundMat!: THREE.ShaderMaterial;
  private whipScarLightMat!: THREE.ShaderMaterial;
  private pendulumBreachGroundMat!: THREE.ShaderMaterial;
  private pendulumBreachSlashMat!: THREE.ShaderMaterial;
  private trailTileMat: THREE.ShaderMaterial;
  private monolithCrackMat!: THREE.ShaderMaterial;
  private enemyOrbShaderMat!: THREE.ShaderMaterial;
  private luminousOrbMat!: THREE.ShaderMaterial;
  private vortexRingMat!: THREE.ShaderMaterial;
  private ringShaderMat!: THREE.ShaderMaterial;
  private sphereWaveShaderMat!: THREE.ShaderMaterial;
  private arcShaderMat!: THREE.ShaderMaterial;
  private telegraphShaderMat!: THREE.ShaderMaterial;
  private flareShaderMat!: THREE.ShaderMaterial;
  private constellationStarMat!: THREE.ShaderMaterial;
  private guillotineFrameMat!: THREE.ShaderMaterial;
  private resonanceHaloMat!: THREE.ShaderMaterial;
  private shieldRingMat!: THREE.MeshBasicMaterial;

  // 4 New 4D Weapons Instanced Pools & Materials
  private playerPendulumMat!: THREE.MeshToonMaterial;
  private pendulumChainMat!: THREE.MeshStandardMaterial;
  private resonancePrismMat!: THREE.MeshToonMaterial;
  private guillotineArchMat!: THREE.MeshStandardMaterial;
  private guillotineBladeMat!: THREE.MeshToonMaterial;
  private minkowskiOuterMat!: THREE.ShaderMaterial;
  private minkowskiInnerMat!: THREE.MeshBasicMaterial;
  private minkowskiRingMat!: THREE.MeshBasicMaterial;
  private pendulumBobPool!: OutlinedInstancedPool;
  private pendulumChainPool!: OutlinedInstancedPool;
  private resonanceHaloPool!: THREE.InstancedMesh;
  private resonancePrismPool!: OutlinedInstancedPool;
  private guillotineFramePool!: THREE.InstancedMesh;
  private guillotineArchPool!: OutlinedInstancedPool;
  private guillotineBladePool!: OutlinedInstancedPool;
  private minkowskiOuterPool!: THREE.InstancedMesh;
  private minkowskiInnerPool!: THREE.InstancedMesh;
  private minkowskiRingPool!: THREE.InstancedMesh;
  private prismNodePool!: OutlinedInstancedPool;
  private prismHaloPool!: THREE.InstancedMesh;
  private focusPolyPool!: OutlinedInstancedPool;
  private focusPolyMat!: THREE.MeshToonMaterial;
  private katnysHeartPool!: THREE.InstancedMesh;
  private mapStyleBasePool!: THREE.InstancedMesh;
  private mapStyleMidPool!: THREE.InstancedMesh;
  private mapStyleTopPool!: THREE.InstancedMesh;
  private mapStyleGiftPool!: THREE.InstancedMesh;
  private mapStyleRibbonPool!: THREE.InstancedMesh;
  private mapStyleStarPool!: THREE.InstancedMesh;
  private mapStyleOrnamentPool!: THREE.InstancedMesh;
  private mapStyleColumnPool!: THREE.InstancedMesh;
  private mapStyleCrystalPool!: THREE.InstancedMesh;
  private mapStyleRingPool!: THREE.InstancedMesh;
  private mapStyleCanopyPool!: THREE.InstancedMesh;
  private mapStyleGroundPool!: THREE.InstancedMesh;
  private mapStyleAmbientPool!: THREE.InstancedMesh;
  private currentMapStyleId: MapStyleId = 'default';
  private lastAppliedBiomeRef: ClayBiome | null = null;
  private sealedPolySlots: Array<{
    zoneId: number;
    triCount: number;
    isInferno: boolean;
    wallPts: Array<{ x: number; z: number }>;
    fillMesh: THREE.Mesh;
    fillMat: THREE.MeshBasicMaterial;
    edgeMesh: THREE.LineSegments;
    edgeMat: THREE.LineBasicMaterial;
    fillPosArr: Float32Array;
    fillColArr: Float32Array;
    edgePosArr: Float32Array;
    tris: Array<{
      x0: number;
      z0: number;
      x1: number;
      z1: number;
      x2: number;
      z2: number;
      cx: number;
      cz: number;
      rx: number;
      rz: number;
      fallMult: number;
    }>;
  }> = [];

  private beamInnerPool!: THREE.InstancedMesh;
  private arcPool!: THREE.InstancedMesh;
  private beamFlarePool!: THREE.InstancedMesh;
  private constellationStarPool!: THREE.InstancedMesh;
  private meritShrineGroup!: THREE.Group;
  private shrineIntactGroup!: THREE.Group;
  private shrineRuinedGroup!: THREE.Group;
  private shrineOuterRing!: THREE.Group;
  private shrineMidRing!: THREE.Group;
  private shrineInnerRing!: THREE.Mesh;
  private shrineCrownGroup!: THREE.Group;
  private shrineCoreMesh!: THREE.Mesh;
  private shrineCoreInnerMesh!: THREE.Mesh;
  private shrineCoreMat!: THREE.MeshStandardMaterial;
  private shrineEnergyMat!: THREE.MeshStandardMaterial;
  private shrineIntactPillars: THREE.Object3D[] = [];
  private shrineConduitCrystals: THREE.Mesh[] = [];
  private shrineOrbitShards: THREE.Mesh[] = [];
  private shrineShatterDebrisPool!: OutlinedInstancedPool;
  private shrineShatterEnergyPool!: THREE.InstancedMesh;
  private shrineShatterFxGroup!: THREE.Group;
  private shrineShatterBeam!: THREE.Mesh;
  private shrineShatterBeamMat!: THREE.MeshBasicMaterial;
  private shrineShatterNova!: THREE.Mesh;
  private shrineShatterNovaMat!: THREE.MeshBasicMaterial;
  private shrineShatterRingA!: THREE.Mesh;
  private shrineShatterRingAMat!: THREE.MeshBasicMaterial;
  private shrineShatterRingB!: THREE.Mesh;
  private shrineShatterRingBMat!: THREE.MeshBasicMaterial;
  private shrineShatterTorus!: THREE.Mesh;
  private shrineShatterTorusMat!: THREE.MeshBasicMaterial;
  private shrineShatterLight!: THREE.PointLight;
  private sanctuaryDropPool!: THREE.InstancedMesh;
  private sanctuaryMeritTex: THREE.CanvasTexture | null = null;
  private telegraphPool!: THREE.InstancedMesh;
  private slamTelegraphPool!: THREE.InstancedMesh;
  private slamTelegraphMat!: THREE.ShaderMaterial;
  private forcefieldDomePool!: THREE.InstancedMesh;
  private forcefieldDomeMat!: THREE.ShaderMaterial;
  private auroraPulsePool!: THREE.InstancedMesh;
  private auroraPulseMat!: THREE.ShaderMaterial;
  private teslaZonePool!: THREE.InstancedMesh;
  private teslaZoneMat!: THREE.ShaderMaterial;
  private chronoDialPool!: THREE.InstancedMesh;
  private chronoDialMat!: THREE.ShaderMaterial;
  private temporalEchoPool!: THREE.InstancedMesh;
  private temporalChargePipPool!: THREE.InstancedMesh;
  private eliteElectricOrbPool!: THREE.InstancedMesh;
  private mortarTelegraphPool!: THREE.InstancedMesh;
  private mortarTelegraphMat!: THREE.MeshBasicMaterial;
  private readonly _invulnBosses: { x: number; y: number; z: number; r: number }[] = Array.from(
    { length: 8 },
    () => ({ x: 0, y: 0, z: 0, r: 2.5 })
  );
  private ringPool!: THREE.InstancedMesh;
  private sphereWavePool!: THREE.InstancedMesh;
  private prismBifrostPool!: THREE.InstancedMesh;
  private prismBifrostMat!: THREE.ShaderMaterial;
  private prismScorchPool!: THREE.InstancedMesh;
  private prismScorchMat!: THREE.ShaderMaterial;
  private prismGuidePool!: THREE.InstancedMesh;
  private prismGuideMat!: THREE.ShaderMaterial;
  private vortexGlassHolePool!: THREE.InstancedMesh;
  private vortexGlassHoleMat!: THREE.ShaderMaterial;

  // Co-op Multi-Tesseract Allies (up to 8) + Chromatic Resonance Chain Particles (Zero-GC)
  private coopAllyEdgeInst!: THREE.InstancedMesh;
  private coopAllyInnerInst!: THREE.InstancedMesh;
  private coopAllyShieldInst!: THREE.InstancedMesh;
  private coopAllyEdgeMat!: THREE.MeshStandardMaterial;
  private coopAllyInnerMat!: THREE.MeshBasicMaterial;
  private coopAllyShieldMat!: THREE.MeshBasicMaterial;
  private coopAllySkinMeshes: THREE.InstancedMesh[] = [];
  private coopAllySkinMats: THREE.MeshPhysicalMaterial[] = [];
  private coopAllyJointMeshes: THREE.InstancedMesh[] = [];
  private coopAllyEnchantAuraMeshes: THREE.InstancedMesh[] = [];
  private coopAllyEnchantAuraMats: THREE.ShaderMaterial[] = [];
  private coopAllyEnchantUniforms: Array<{
    uEnchantActive: { value: number };
    uEnchantTime: { value: number };
    uEnchantColor: { value: THREE.Color };
    uEnchantRainbow: { value: number };
    uEnchantIsBiColor: { value: number };
    uEnchantSecondaryColor: { value: THREE.Color };
    uEnchantPattern: { value: number };
  }> = [];
  private coopZapTrails = new Map<number, Array<{ t: number; x: number; z: number; heading: number }>>();
  private coopZapWasActive = new Map<number, number>();
  private coopAllyProjected4D: THREE.Vector3[] = Array.from({ length: 16 }, () => new THREE.Vector3());
  private coopTetherParticleInst!: THREE.InstancedMesh;
  private coopTetherParticleMat!: THREE.MeshBasicMaterial;
  private coopAllyShieldDomeInst!: THREE.InstancedMesh;
  private coopAllyShieldDomeMat!: THREE.MeshBasicMaterial;
  private coopReviveRingInst!: THREE.InstancedMesh;
  private coopReviveRingMat!: THREE.MeshBasicMaterial;

  // Pre-allocated Opening Cinematic 4D wireframe hyper-shapes & 3D shockwave (Zero-GC)
  private introHyperEdgeInst!: THREE.InstancedMesh;
  private introHyperEdgeMat!: THREE.MeshBasicMaterial;
  private introShockSphereMesh!: THREE.Mesh;
  private introShockSphereMat!: THREE.MeshBasicMaterial;
  private introShockOuterMesh!: THREE.Mesh;
  private introShockOuterMat!: THREE.MeshBasicMaterial;
  private introVerts4DBuf: THREE.Vector3[] = Array.from({ length: 16 }, () => new THREE.Vector3());

  private disposableGeos: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];
  private allSimplePools: THREE.InstancedMesh[] = [];
  private allOutlinedPools: OutlinedInstancedPool[] = [];
  private isMobileDevice = false;
  private overlayDirty = false;

  private camX = 0;
  private camZ = 0;
  private camLeadX = 0;
  private camLeadZ = 0;
  private camBossBiasX = 0;
  private camBossBiasZ = 0;
  private camBossRevealTimer = 0;
  private camBossRevealId = -1;
  private camLastLevel = 1;
  private camEventZoomTimer = 0;
  private camZoomMult = 1.0;
  private camYawOffset = 0;
  private camElevOffset = 0;
  private camRollRad = 0;
  private camImpulseX = 0;
  private camImpulseY = 0;
  private camImpulseZ = 0;
  private camImpulseVx = 0;
  private camImpulseVy = 0;
  private camImpulseVz = 0;
  private camLastObservedShake = 0;
  private camTrauma = 0;
  private camSmoothVx = 0;
  private camSmoothVz = 0;
  private camRecoilCooldown = 0;
  private camRecoilSign = 1;
  private camFocusX = 0;
  private camFocusY = 0;
  private camFocusZ = 0;
  private camRightX = 0.70710678;
  private camRightY = 0;
  private camRightZ = -0.70710678;
  private camUpX = -0.3810688;
  private camUpY = 0.84236;
  private camUpZ = -0.3810688;
  private _camRightVec = new THREE.Vector3();
  private _camUpVec = new THREE.Vector3();
  private _camFwdVec = new THREE.Vector3();
  private _camUpTiltVec = new THREE.Vector3();
  private _cursorRaycaster = new THREE.Raycaster();
  private _cursorNdc = new THREE.Vector2();
  private currentBiomeId = '';
  private currentArenaId: SpawnArenaId = 'base';
  private targetFogDensity = 0.08;
  private targetFogNear = 76;
  private targetFogFar = 168;
  private fogBlend = 0;
  private dynamicResScale = 1.0;
  private baseHemiHex = 0xffffff;
  private baseHemiGroundHex = 0x5c5e66;
  private baseHemiIntensity = 0.86;
  private baseKeyIntensity = 1.56;
  private baseFogBgHex = 0xded9cf;
  private baseFogOverlayHex = 0xded9cf;
  private hadAtmosphericEvent = false;
  private _atmoColorA = new THREE.Color();
  private _atmoColorB = new THREE.Color();
  private readonly _katnysZAxis = new THREE.Vector3(0, 0, 1);
  private lastTitleTimeSec = 0;
  private runTimeOffset = 0;
  private constellationPulse = 0;
  private lastConstellationTimeSec = 0;
  private constellationSpawnTimer = 0.8;
  private constellationPassers: Array<{
    kind: StandardEnemyKind;
    x: number;
    z: number;
    vx: number;
    vz: number;
    radius: number;
    rotX: number;
    rotY: number;
  }> = [];
  private contextLost = false;
  private rafOrTimerId = 0;
  private destroyed = false;
  private tesseractPhase = 0;
  private smoothTesseractHeading = -Math.PI * 0.75;
  private tesseractHeadingInit = false;
  private smoothSandevistan = 0;
  private overlayCanvas: HTMLCanvasElement;
  private overlayCtx: CanvasRenderingContext2D | null;

  // Per-frame zero-allocation scratch pools
  private _mortarDropShadows: Array<{ x: number; z: number; radius: number; prog: number }> = [];
  private _donutChargeFlares: Array<{ x: number; y: number; z: number; charge: number }> = [];
  private _enemyCounts: Record<StandardEnemyKind, number> = {
    tetra_dart: 0,
    octa_drone: 0,
    cube_heavy: 0,
    prism_turret: 0,
    orb_caster: 0,
    spike_star: 0,
    dodeca_guard: 0,
    obelisk_colossus: 0,
    torus_weaver: 0,
    chrono_sentinel: 0,
    cube_scout: 0,
    cube_artillery: 0,
    cube_fort: 0,
    tetra_archer: 0,
    tetra_laser: 0,
    torus_disc: 0,
    torus_sentinel: 0,
    torus_healer: 0,
    octa_prism: 0,
    octa_summoner: 0,
    octa_shielder: 0,
    pylon_spark: 0,
    pylon_warden: 0,
    pylon_tesla: 0,
    pylon_amplifier: 0,
    chrono_warden: 0,
    chrono_sniper: 0,
    chrono_lancer: 0,
    chrono_phantom: 0,
    chrono_dialist: 0,
    chrono_echo: 0,
  };
  private _shardCounts: Record<ShardShape, number> = { cube: 0, wedge: 0, slab: 0, prism: 0 };
  private _shardOutlineCounts: Record<ShardShape, number> = { cube: 0, wedge: 0, slab: 0, prism: 0 };
  private _pylonTierCounts = [0, 0, 0, 0, 0];
  private _columnsScratch: ColumnObstacle[] = [];
  private _monolithsScratch: ArenaMonolithObstacle[] = [];

  constructor(
    container: HTMLElement,
    initialBiome: ClayBiome,
    initialQuality?: GraphicsQualityPreset,
    options?: { safeMode?: boolean }
  ) {
    this.container = container;
    this.safeMode = Boolean(options?.safeMode);
    this.isMobileDevice =
      typeof window !== 'undefined' &&
      (Boolean(window.matchMedia?.('(pointer: coarse)').matches) ||
        Math.min(window.innerWidth, window.innerHeight) < 768);

    const preferAntialias =
      !this.safeMode &&
      !this.isMobileDevice &&
      initialQuality !== 'ultra_low' &&
      initialQuality !== 'low';
    const webglBoot = createResilientWebGLRenderer(preferAntialias, this.safeMode);
    this.renderer = webglBoot.renderer;
    this.isSoftwareGl = webglBoot.isSoftwareGl;
    this.hasStencil = webglBoot.hasStencil;
    this.gpuRendererString = webglBoot.gpuRendererString;
    this.renderer.debug.onShaderError = (gl, program, glVertexShader, glFragmentShader) => {
      if (gl.isContextLost()) {
        this.markContextLost('WebGL context lost during shader compilation');
        return;
      }
      const progLog = (gl.getProgramInfoLog(program) || '').trim();
      const vLog = (gl.getShaderInfoLog(glVertexShader) || '').trim();
      const fLog = (gl.getShaderInfoLog(glFragmentShader) || '').trim();
      if (progLog || vLog || fLog) {
        console.error('Magic Geometry Shader Error:', progLog, vLog, fLog);
      }
    };

    const effectiveInitialQuality = this.safeMode
      ? 'low'
      : this.isSoftwareGl && !hasSavedGraphicsQuality()
        ? 'low'
        : (initialQuality ?? detectDefaultGraphicsQuality(this.isSoftwareGl, this.isMobileDevice));
    this.qualityPreset = effectiveInitialQuality;
    this.qualityConfig = GRAPHICS_QUALITY_CONFIGS[this.qualityPreset];
    this.floorHoleUniforms.uFloorDetail.value = !this.qualityConfig.simpleFloorShader ? 1 : 0;

    const dpr = this.computeEffectiveDpr();
    this.smoothDpr = dpr;
    this.targetDpr = dpr;
    this.smoothShadowFactor =
      !this.safeMode && !this.isSoftwareGl && this.qualityConfig.shadowsEnabled ? 1 : 0;
    this.smoothFogQualityFactor =
      !this.safeMode && this.qualityConfig.fogOverlayAllArenas ? 1 : 0;
    this.smoothAstigmatismFactor =
      !this.safeMode && this.qualityConfig.astigmatism ? 1 : 0;
    this.smoothEnemyOutlineFactor = this.qualityConfig.enemyOutlines ? 1 : 0;
    this.smoothShardOutlineFactor = !this.safeMode && this.qualityConfig.shardOutlines ? 1 : 0;

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled =
      !this.safeMode && !this.isSoftwareGl && this.qualityConfig.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setClearColor(initialBiome.fogHex, 1);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.position = 'absolute';
    this.renderer.domElement.style.top = '0';
    this.renderer.domElement.style.left = '0';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Lightweight 2D HUD overlay canvas for vivid golden critical hit popups
    this.overlayCanvas = document.createElement('canvas');
    this.overlayCanvas.style.position = 'absolute';
    this.overlayCanvas.style.inset = '0';
    this.overlayCanvas.style.width = '100%';
    this.overlayCanvas.style.height = '100%';
    this.overlayCanvas.style.pointerEvents = 'none';
    this.overlayCanvas.style.zIndex = '2';
    this.overlayCanvas.style.display = 'none';
    container.appendChild(this.overlayCanvas);
    this.overlayCtx = this.overlayCanvas.getContext('2d');
    if (typeof window !== 'undefined') {
      const nav = window.navigator as Navigator & { standalone?: boolean };
      const isIOS =
        /iphone|ipad|ipod/i.test(nav.userAgent || '') ||
        (nav.platform === 'MacIntel' && (nav.maxTouchPoints || 0) > 1);
      const isStandalone =
        nav.standalone === true ||
        (typeof window.matchMedia === 'function' &&
          (window.matchMedia('(display-mode: standalone)').matches ||
            window.matchMedia('(display-mode: fullscreen)').matches));
      this.isStandaloneIOS = isIOS && isStandalone;
    }
    const initialSize = this.refreshViewportSizeCache();
    const overlayDpr = this.computeOverlayDpr(dpr);
    this.overlayCanvas.width = Math.max(1, Math.floor(initialSize.w * overlayDpr));
    this.overlayCanvas.height = Math.max(1, Math.floor(initialSize.h * overlayDpr));

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(initialBiome.fogHex);
    this.scene.fog = new THREE.Fog(initialBiome.fogHex, 76, 168);

    const w = initialSize.w;
    const h = initialSize.h;
    const aspect = w / h;
    const halfH = 18.5;
    this.camera = new THREE.OrthographicCamera(
      -halfH * aspect,
      halfH * aspect,
      halfH,
      -halfH,
      0.1,
      240
    );
    this.camera.position.set(42, 36, 42);
    this.camera.lookAt(0, 0, 0);
    this.renderer.setSize(w, h, false);

    // Hardware GPU post-process prismatic chromatic distortion & ripple target.
    if (!this.isSoftwareGl && !this.safeMode) {
      const postDpr = this.computePostDpr(dpr);
      this.rtScene = new THREE.WebGLRenderTarget(
        Math.max(1, Math.floor(w * postDpr)),
        Math.max(1, Math.floor(h * postDpr)),
        {
          type: THREE.UnsignedByteType,
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          stencilBuffer: webglBoot.hasStencil,
        }
      );
      this.postScene = new THREE.Scene();
      this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const postGeo = new THREE.PlaneGeometry(2, 2);
      this.disposableGeos.push(postGeo);
      this.postMat = createPostDistortionMaterial();
      this.postMat.uniforms.tDiffuse.value = this.rtScene.texture;
      this.postMat.uniforms.uAspect.value = aspect;
      this.disposableMats.push(this.postMat);
      this.postScene.add(new THREE.Mesh(postGeo, this.postMat));
    }

    // High-contrast studio lighting for sculpted cartoon shapes
    this.hemiLight = new THREE.HemisphereLight(0xffffff, 0x5c5e66, 0.86);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffffff, 1.56);
    this.keyLight.position.set(22, 38, 16);
    this.keyLight.castShadow =
      !this.safeMode && !this.isSoftwareGl && this.qualityConfig.shadowsEnabled;
    const shadowSize = this.isMobileDevice
      ? Math.min(512, this.qualityConfig.shadowMapSize)
      : this.qualityConfig.shadowMapSize;
    this.keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    const d = 36;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 100;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.keyLight.shadow.intensity = this.smoothShadowFactor;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    // Soft radiant lantern hovering above the player in Abyss so the dark arena stays legible & atmospheric
    this.abyssLight = new THREE.PointLight(0xdbeafe, 0, 42, 1.25);
    this.abyssLight.position.set(0, 6.8, 0);
    this.scene.add(this.abyssLight);

    // Subtle dynamic light + soft ground halo emitted by the Tesseract's equipped energy color
    this.tesseractEnergyLight = new THREE.PointLight(0x9be7ff, 0.55, 11.0, 1.8);
    this.tesseractEnergyLight.position.set(0, 2.0, 0);
    this.scene.add(this.tesseractEnergyLight);

    const haloGeo = new THREE.PlaneGeometry(5.6, 5.6);
    haloGeo.rotateX(-Math.PI / 2);
    this.tesseractLightHaloMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(0x9be7ff) },
        uHasTint: { value: 0 },
        uStrength: { value: 0.22 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: true,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uHasTint;
        uniform float uStrength;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float d = length(p);
          if (d >= 1.0) discard;
          float pulse = 0.93 + 0.07 * sin(uTime * 2.4);
          float falloff = pow(1.0 - d, 2.3);
          float rimRing = smoothstep(0.62, 0.78, d) * (1.0 - smoothstep(0.84, 0.98, d)) * 0.42;
          float core = exp(-d * d * 8.5) * 0.35;
          vec3 prism = 0.55 + 0.45 * cos(6.28318 * (d * 0.65 - uTime * 0.22 + vec3(0.0, 0.33, 0.67)));
          vec3 col = mix(mix(vec3(0.82, 0.95, 1.0), prism, 0.45), uColor, uHasTint);
          float alpha = clamp((falloff * 0.62 + core + rimRing) * uStrength * pulse, 0.0, 0.42);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    this.tesseractLightHalo = new THREE.Mesh(haloGeo, this.tesseractLightHaloMat);
    this.tesseractLightHalo.position.set(0, 0.042, 0);
    this.tesseractLightHalo.renderOrder = 1;
    this.scene.add(this.tesseractLightHalo);
    this.disposableGeos.push(haloGeo);
    this.disposableMats.push(this.tesseractLightHaloMat);

    this.toonGradient = createToonGradientTexture();
    this.outlineMat = new THREE.MeshBasicMaterial({
      color: 0x070709,
      side: THREE.BackSide,
    });

    // Architectural Detailed Slab Floor + 3-Layer Sculptural Props (needed immediately for Title Screen)
    this.floorTex = createSlabFloorTexture(initialBiome, 'base');
    this.floorTex.anisotropy = Math.min(
      this.qualityConfig.floorAnisotropy,
      this.renderer.capabilities.getMaxAnisotropy()
    );
    this.floorTexCache.set(`${initialBiome.id}:base`, this.floorTex);

    const floorGeo = new THREE.PlaneGeometry(240, 240);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshLambertMaterial({ map: this.floorTex });
    attachGroundBiomeShader(floorMat, this.floorHoleUniforms);
    this.floorMesh = new THREE.Mesh(floorGeo, floorMat);
    this.floorMesh.receiveShadow = true;
    this.scene.add(this.floorMesh);
    this.disposableGeos.push(floorGeo);
    this.disposableMats.push(floorMat);

    const pillarGeo = toFlatGeometry(new THREE.BoxGeometry(2.6, 0.56, 2.6));
    const pillarMat = new THREE.MeshToonMaterial({
      color: initialBiome.pillarHex,
      gradientMap: this.toonGradient,
    });
    this.pillarPool = this.createOutlinedPool(pillarGeo, pillarMat, MAX_PROPS, 0.14, true);

    const spireGeo = toFlatGeometry(new THREE.CylinderGeometry(0.42, 0.78, 3.1, 4));
    const spireMat = new THREE.MeshToonMaterial({
      color: 0x4b4e57,
      gradientMap: this.toonGradient,
    });
    this.spirePool = this.createOutlinedPool(spireGeo, spireMat, MAX_PROPS, 0.15, true);

    const anchorGeo = toFlatGeometry(new THREE.OctahedronGeometry(0.45, 0));
    this.anchorMat = new THREE.MeshToonMaterial({
      color: initialBiome.accentHex,
      gradientMap: this.toonGradient,
    });
    this.anchorPool = this.createOutlinedPool(anchorGeo, this.anchorMat, MAX_PROPS, 0.11, false);

    const tetraPropGeo = toFlatGeometry(new THREE.CylinderGeometry(0, 1.08, 2.35, 3));
    this.tetraPropPool = this.createOutlinedPool(tetraPropGeo, spireMat, MAX_PROPS, 0.14, true);
    const torusPropGeo = toFlatGeometry(new THREE.TorusGeometry(1.12, 0.25, 6, 14));
    this.torusPropPool = this.createOutlinedPool(torusPropGeo, this.anchorMat, MAX_PROPS, 0.12, true);
    const hourglassPropGeo = createHourglassPropGeometry();
    const hourglassPropMat = new THREE.MeshToonMaterial({
      color: 0xc28a2e,
      gradientMap: this.toonGradient,
    });
    this.hourglassPropPool = this.createOutlinedPool(hourglassPropGeo, hourglassPropMat, MAX_PROPS, 0.13, true);
    this.disposableMats.push(hourglassPropMat);
    this.currentBiomeId = initialBiome.id;

    // Arena-specific architectural pools (Tall solid obstacles mark Stencil=1 so X-ray reveals the tesseract behind them)
    const tallColGeo = toFlatGeometry(new THREE.BoxGeometry(1, 1, 1));
    const tallColMat = new THREE.MeshToonMaterial({
      color: 0x9ca0aa,
      gradientMap: this.toonGradient,
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: THREE.AlwaysStencilFunc,
      stencilFail: THREE.KeepStencilOp,
      stencilZFail: THREE.KeepStencilOp,
      stencilZPass: THREE.ReplaceStencilOp,
    });
    this.tallColumnPool = this.createOutlinedPool(tallColGeo, tallColMat, 144, 0.08, true);
    this.tallColumnPool.main.renderOrder = 1;
    this.tallColumnPool.outline.renderOrder = 1;
    const tallColFadeMat = new THREE.MeshToonMaterial({
      color: 0x9ca0aa,
      gradientMap: this.toonGradient,
      transparent: true,
      opacity: 0.27,
      depthWrite: false,
    });
    this.tallColumnFadePool = this.createSimplePool(tallColGeo, tallColFadeMat, 24);
    this.tallColumnFadePool.castShadow = false;
    this.tallColumnFadePool.receiveShadow = false;
    this.tallColumnFadePool.renderOrder = 2;
    this.disposableMats.push(tallColFadeMat);

    // Solid Pyramid Obelisk (Tetrahedron City cover)
    const solidPyrBase = new THREE.CylinderGeometry(1.02, 1.08, 0.14, 3);
    solidPyrBase.translate(0, 0.07, 0);
    const solidPyrBody = new THREE.CylinderGeometry(0.06, 0.98, 0.88, 3);
    solidPyrBody.translate(0, 0.56, 0);
    const solidPyrGeo = mergeFlatGeometries([solidPyrBase, solidPyrBody]);
    const solidPyrMat = new THREE.MeshToonMaterial({
      color: 0xb45309,
      gradientMap: this.toonGradient,
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: THREE.AlwaysStencilFunc,
      stencilFail: THREE.KeepStencilOp,
      stencilZFail: THREE.KeepStencilOp,
      stencilZPass: THREE.ReplaceStencilOp,
    });
    this.solidPyramidPool = this.createOutlinedPool(solidPyrGeo, solidPyrMat, 96, 0.08, true);
    this.solidPyramidPool.main.renderOrder = 1;
    this.solidPyramidPool.outline.renderOrder = 1;

    // Solid Torus Sanctum Monolith (Arène des Tores cover — crisp un-stretched circular ring on pedestal)
    const solidTorusBase = new THREE.CylinderGeometry(0.94, 1.04, 0.18, 12);
    solidTorusBase.translate(0, 0.09, 0);
    const solidTorusRing = new THREE.TorusGeometry(0.62, 0.19, 8, 16);
    solidTorusRing.translate(0, 0.94, 0);
    const solidTorusCore = new THREE.OctahedronGeometry(0.24, 0);
    solidTorusCore.translate(0, 0.94, 0);
    const solidTorusGeo = mergeFlatGeometries([solidTorusBase, solidTorusRing, solidTorusCore]);
    const solidTorusMat = new THREE.MeshToonMaterial({
      color: 0x4f46e5,
      gradientMap: this.toonGradient,
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: THREE.AlwaysStencilFunc,
      stencilFail: THREE.KeepStencilOp,
      stencilZFail: THREE.KeepStencilOp,
      stencilZPass: THREE.ReplaceStencilOp,
    });
    this.solidTorusPool = this.createOutlinedPool(solidTorusGeo, solidTorusMat, 96, 0.08, true);
    this.solidTorusPool.main.renderOrder = 1;
    this.solidTorusPool.outline.renderOrder = 1;

    // Solid Octahedron Crystal Monolith (Citadelle des Octaèdres cover)
    const solidOctaBase = new THREE.CylinderGeometry(0.94, 1.06, 0.14, 4);
    solidOctaBase.rotateY(Math.PI / 4);
    solidOctaBase.translate(0, 0.07, 0);
    const solidOctaLower = new THREE.CylinderGeometry(0.96, 0.34, 0.36, 4);
    solidOctaLower.rotateY(Math.PI / 4);
    solidOctaLower.translate(0, 0.32, 0);
    const solidOctaUpper = new THREE.CylinderGeometry(0.05, 0.96, 0.50, 4);
    solidOctaUpper.rotateY(Math.PI / 4);
    solidOctaUpper.translate(0, 0.75, 0);
    const solidOctaGeo = mergeFlatGeometries([solidOctaBase, solidOctaLower, solidOctaUpper]);
    const solidOctaMat = new THREE.MeshToonMaterial({
      color: 0x059669,
      gradientMap: this.toonGradient,
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: THREE.AlwaysStencilFunc,
      stencilFail: THREE.KeepStencilOp,
      stencilZFail: THREE.KeepStencilOp,
      stencilZPass: THREE.ReplaceStencilOp,
    });
    this.solidOctaPool = this.createOutlinedPool(solidOctaGeo, solidOctaMat, 96, 0.08, true);
    this.solidOctaPool.main.renderOrder = 1;
    this.solidOctaPool.outline.renderOrder = 1;

    const fogPlaneGeo = new THREE.PlaneGeometry(180, 180);
    fogPlaneGeo.rotateX(-Math.PI / 2);
    this.fogOverlayMat = createPerlinFogOverlayMaterial();
    this.fogOverlayMesh = new THREE.Mesh(fogPlaneGeo, this.fogOverlayMat);
    this.fogOverlayMesh.position.y = 3.8;
    this.fogOverlayMesh.renderOrder = 14;
    this.fogOverlayMesh.visible = true;
    this.scene.add(this.fogOverlayMesh);
    this.disposableGeos.push(fogPlaneGeo);
    this.disposableMats.push(
      tallColMat,
      solidPyrMat,
      solidTorusMat,
      solidOctaMat,
      this.fogOverlayMat,
      this.outlineMat,
      pillarMat,
      spireMat,
      this.anchorMat
    );

    // Lightweight uniforms touched by applyBiome() on Title Screen switches
    this.bossAccentMat = new THREE.MeshBasicMaterial({
      color: initialBiome.accentHex,
    });
    this.trailGroundMat = createTrailGroundMaterial();
    this.trailTileMat = this.trailGroundMat;
    this.disposableMats.push(this.bossAccentMat, this.trailGroundMat);

    this.shadowTex = createContactShadowTexture();
    this.sharedContactShadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    this.hollowShadowTex = createHollowShadowRingTexture();
    this.sharedHollowShadowMat = new THREE.MeshBasicMaterial({
      map: this.hollowShadowTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    // Skip synchronous HalfFloat cube PMREM generation at boot so constrained
    // GPUs and sandboxed iframes never suffer an early WebGL context loss.
    this.tesseractEnvMap = null;

    this.tesseractEdgeMat = new THREE.MeshPhysicalMaterial({
      color: 0x09090b,
      metalness: 0.14,
      roughness: 0.68,
      clearcoat: 0.28,
      clearcoatRoughness: 0.24,
      iridescence: 0,
      iridescenceIOR: 1.3,
      sheen: 0,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color(0xffffff),
      envMap: this.tesseractEnvMap,
      envMapIntensity: 1.55,
      stencilWrite: this.hasStencil,
      stencilRef: 0,
      stencilFunc: THREE.AlwaysStencilFunc,
      stencilFail: THREE.KeepStencilOp,
      stencilZFail: THREE.KeepStencilOp,
      stencilZPass: THREE.ReplaceStencilOp,
    });
    this.attachTesseractEnchantShader(this.tesseractEdgeMat, this.tesseractEnchantUniforms);
    this.tesseractEnchantAuraMat = this.createTesseractEnchantAuraMaterial(this.tesseractEnchantUniforms);

    this.tesseractInnerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      stencilWrite: this.hasStencil,
      stencilRef: 0,
      stencilFunc: THREE.AlwaysStencilFunc,
      stencilFail: THREE.KeepStencilOp,
      stencilZFail: THREE.KeepStencilOp,
      stencilZPass: THREE.ReplaceStencilOp,
    });
    this.tesseractXrayMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(0x38bdf8) },
        uSecondaryColor: { value: new THREE.Color(0xffffff) },
        uPrism: { value: 1 },
      },
      transparent: true,
      depthTest: true,
      depthFunc: THREE.GreaterDepth,
      depthWrite: false,
      stencilWrite: this.hasStencil,
      stencilRef: 1,
      stencilFunc: THREE.EqualStencilFunc,
      stencilFail: THREE.KeepStencilOp,
      stencilZFail: THREE.KeepStencilOp,
      stencilZPass: THREE.KeepStencilOp,
      vertexShader: `
        varying vec3 vViewNormal;
        varying vec3 vViewPos;
        void main() {
          #ifdef USE_INSTANCING
            vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
            vViewNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal);
          #else
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            vViewNormal = normalize(normalMatrix * normal);
          #endif
          vViewPos = -mvPosition.xyz;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        uniform vec3 uSecondaryColor;
        uniform float uPrism;
        varying vec3 vViewNormal;
        varying vec3 vViewPos;
        void main() {
          vec3 n = normalize(vViewNormal);
          vec3 v = normalize(vViewPos);
          float ndv = abs(dot(n, v));
          float fresnel = pow(1.0 - clamp(ndv, 0.0, 1.0), 1.35);
          float scan = 0.80 + 0.20 * sin(gl_FragCoord.y * 0.62 - uTime * 9.5);
          float pulse = 0.92 + 0.08 * sin(uTime * 4.4);
          vec3 prismShift = 0.56 + 0.44 * cos(6.28318 * (gl_FragCoord.y * 0.012 - uTime * 0.38 + vec3(0.0, 0.33, 0.67)));
          vec3 baseCol = mix(uColor, mix(uColor, prismShift, 0.32), uPrism);
          vec3 col = mix(baseCol, uSecondaryColor, 0.18 + fresnel * 0.52) * (1.12 + fresnel * 0.42);
          float alpha = clamp((0.68 + fresnel * 0.28) * scan * pulse, 0.0, 0.95);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    this.tesseractXrayHaloMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(0x38bdf8) },
        uSecondaryColor: { value: new THREE.Color(0xffffff) },
        uPrism: { value: 1 },
      },
      transparent: true,
      depthTest: true,
      depthFunc: THREE.GreaterDepth,
      depthWrite: false,
      side: THREE.FrontSide,
      stencilWrite: this.hasStencil,
      stencilRef: 1,
      stencilFunc: THREE.EqualStencilFunc,
      stencilFail: THREE.KeepStencilOp,
      stencilZFail: THREE.KeepStencilOp,
      stencilZPass: THREE.KeepStencilOp,
      vertexShader: `
        varying vec3 vViewNormal;
        varying vec3 vViewPos;
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          vViewNormal = normalize(normalMatrix * normal);
          vViewPos = -mvPosition.xyz;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        uniform vec3 uSecondaryColor;
        uniform float uPrism;
        varying vec3 vViewNormal;
        varying vec3 vViewPos;
        void main() {
          vec3 n = normalize(vViewNormal);
          vec3 v = normalize(vViewPos);
          float facing = clamp(dot(n, v), 0.0, 1.0);
          float softCore = pow(facing, 1.65);
          float rimRing = smoothstep(0.16, 0.44, facing) * (1.0 - smoothstep(0.46, 0.72, facing)) * 0.55;
          float scan = 0.72 + 0.28 * sin(gl_FragCoord.y * 0.58 - uTime * 8.0);
          vec3 prismShift = 0.56 + 0.44 * cos(6.28318 * (gl_FragCoord.y * 0.014 - uTime * 0.35 + vec3(0.0, 0.33, 0.67)));
          vec3 col = mix(uColor, mix(uColor, prismShift, 0.35), uPrism);
          col = mix(col, uSecondaryColor, rimRing * 0.45);
          float alpha = clamp((softCore * 0.22 + rimRing * 0.16) * scan, 0.0, 0.28);
          if (alpha < 0.008) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    // Hollow Wireframe-Only 4D Tesseract Player
    this.tesseractGroup = new THREE.Group();
    this.sharedStrutGeo = new THREE.BoxGeometry(1, 1, 1);
    this.sharedJointGeo = new THREE.BoxGeometry(1, 1, 1);
    const xrayHaloGeo = new THREE.SphereGeometry(1.26, 20, 14);
    this.disposableGeos.push(this.sharedStrutGeo, this.sharedJointGeo, xrayHaloGeo);

    this.tesseractEdgeInst = new THREE.InstancedMesh(this.sharedStrutGeo, this.tesseractEdgeMat, 32);
    this.tesseractEdgeInst.castShadow = true;
    this.tesseractEdgeInst.frustumCulled = false;
    this.tesseractEdgeInst.renderOrder = 3;

    this.tesseractInnerEdgeInst = new THREE.InstancedMesh(this.sharedStrutGeo, this.tesseractInnerMat, 32);
    this.tesseractInnerEdgeInst.frustumCulled = false;
    this.tesseractInnerEdgeInst.renderOrder = 3;

    this.tesseractJointInst = new THREE.InstancedMesh(this.sharedJointGeo, this.tesseractEdgeMat, 16);
    this.tesseractJointInst.castShadow = true;
    this.tesseractJointInst.frustumCulled = false;
    this.tesseractJointInst.renderOrder = 3;

    this.tesseractXrayHaloMesh = new THREE.Mesh(xrayHaloGeo, this.tesseractXrayHaloMat);
    this.tesseractXrayHaloMesh.position.y = 1.60;
    this.tesseractXrayHaloMesh.frustumCulled = false;
    this.tesseractXrayHaloMesh.renderOrder = 15;
    this.tesseractXrayHaloMesh.visible = false;

    this.tesseractXrayInst = new THREE.InstancedMesh(this.sharedStrutGeo, this.tesseractXrayMat, 32);
    this.tesseractXrayInst.frustumCulled = false;
    this.tesseractXrayInst.renderOrder = 16;
    this.tesseractXrayInst.count = 0;

    this.tesseractXrayJointInst = new THREE.InstancedMesh(this.sharedJointGeo, this.tesseractXrayMat, 16);
    this.tesseractXrayJointInst.frustumCulled = false;
    this.tesseractXrayJointInst.renderOrder = 16;
    this.tesseractXrayJointInst.count = 0;

    this.tesseractEnchantAuraInst = new THREE.InstancedMesh(
      this.sharedStrutGeo,
      this.tesseractEnchantAuraMat,
      32
    );
    this.tesseractEnchantAuraInst.frustumCulled = false;
    this.tesseractEnchantAuraInst.renderOrder = 4;
    this.tesseractEnchantAuraInst.count = 0;

    this.shieldAegisMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.38,
      roughness: 0.05,
      metalness: 0.25,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.shieldAegisInst = new THREE.InstancedMesh(this.sharedStrutGeo, this.shieldAegisMat, 32);
    this.shieldAegisInst.frustumCulled = false;
    this.shieldAegisInst.renderOrder = 5;
    this.shieldAegisInst.count = 0;

    this.shieldAegisJointInst = new THREE.InstancedMesh(this.sharedJointGeo, this.shieldAegisMat, 16);
    this.shieldAegisJointInst.frustumCulled = false;
    this.shieldAegisJointInst.renderOrder = 5;
    this.shieldAegisJointInst.count = 0;

    this.sharedPlayerShadowGeo = new THREE.PlaneGeometry(2.6, 2.6);
    this.sharedPlayerShadowGeo.rotateX(-Math.PI / 2);
    this.disposableGeos.push(this.sharedPlayerShadowGeo);
    this.tesseractShadowMesh = new THREE.Mesh(this.sharedPlayerShadowGeo, this.sharedHollowShadowMat);
    this.tesseractShadowMesh.position.y = 0.02;

    this.tesseractGroup.add(
      this.tesseractShadowMesh,
      this.tesseractXrayHaloMesh,
      this.tesseractXrayInst,
      this.tesseractXrayJointInst,
      this.tesseractEdgeInst,
      this.tesseractInnerEdgeInst,
      this.tesseractJointInst,
      this.tesseractEnchantAuraInst,
      this.shieldAegisInst,
      this.shieldAegisJointInst
    );
    this.scene.add(this.tesseractGroup);

    this.disposableMats.push(
      this.sharedContactShadowMat,
      this.sharedHollowShadowMat,
      this.tesseractEdgeMat,
      this.tesseractEnchantAuraMat,
      this.tesseractInnerMat,
      this.tesseractXrayMat,
      this.tesseractXrayHaloMat,
      this.shieldAegisMat
    );
    // Remaining enemy, weapon, 4D, sanctuary, coop, and intro pools warm incrementally
    // via stepDeferredBoot() after the first Title Menu frame renders.
  }

  /**
   * Advances deferred 3D pool initialization by one tiny stage per idle slice.
   * Returns true while additional stages remain.
   */
  public stepDeferredBoot(): boolean {
    if (this.destroyed) return false;
    if (this.bootStage === 0) {
      this.initGameplayStage1();
      this.bootStage = 1;
      return true;
    }
    if (this.bootStage === 1) {
      this.initGameplayStage2();
      this.bootStage = 2;
      return true;
    }
    if (this.bootStage === 2) {
      this.initGameplayStage3();
      this.bootStage = 3;
      return false;
    }
    return false;
  }

  /**
   * Synchronously guarantees all gameplay/sanctuary/coop 3D pools are constructed.
   */
  public ensureGameplayPoolsReady(): void {
    while (this.bootStage < 3) {
      this.stepDeferredBoot();
    }
  }

  private yieldAnimationFrame(): Promise<void> {
    return new Promise((resolve) => {
      if (typeof requestAnimationFrame !== 'undefined') {
        requestAnimationFrame(() => resolve());
      } else {
        setTimeout(resolve, 16);
      }
    });
  }

  public getGpuFingerprint(): string {
    const rendererStr = this.gpuRendererString || (this.isSoftwareGl ? 'software' : 'webgl');
    const dprBucket = Math.round((typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1) * 10);
    const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency ?? 4 : 4;
    return `${rendererStr}|dpr:${dprBucket}|c:${cores}|m:${this.isMobileDevice ? 1 : 0}`;
  }

  public hasArenaPrepared(biome: ClayBiome, arenaId: SpawnArenaId): boolean {
    return this.floorTexCache.has(`${biome.id}:${arenaId}`);
  }

  /**
   * Ensures baked global optical/fog textures exist and are bound to active shader materials.
   */
  public ensureBakedGlobalTextures(): void {
    if (!this.bakedFlareTex) {
      this.bakedFlareTex = bakeOpticalFlareTexture(512);
    }
    if (!this.bakedFogNoiseTex) {
      this.bakedFogNoiseTex = bakeFogNoiseTexture(256);
    }
    if (this.fogOverlayMat) {
      this.fogOverlayMat.uniforms.tFogNoise.value = this.bakedFogNoiseTex;
      this.fogOverlayMat.uniforms.uUseBakedFog.value = this.qualityConfig.bakedFogNoise ? 1.0 : 0.0;
    }
    if (this.flareShaderMat) {
      this.flareShaderMat.uniforms.tBakedFlare.value = this.bakedFlareTex;
      this.flareShaderMat.uniforms.uUseBaked.value = this.qualityConfig.bakedOpticalFlares ? 1.0 : 0.0;
    }
  }

  /**
   * Runs a brief non-blocking launch pre-warm pipeline:
   *  1) Bakes optical starburst/halo + seamless fog noise textures
   *  2) Constructs all 3D gameplay pools across animation frames
   *  3) Pre-compiles WebGL shader programs (weapons, bosses, halos, post-FX)
   *  4) Optionally runs a real offscreen GPU stress micro-benchmark (or loads valid cache)
   */
  public async prepareLaunchAssets(params: {
    biome: ClayBiome;
    arenaId: SpawnArenaId;
    runAutoBenchmark: boolean;
    forceBenchmark?: boolean;
    onProgress?: (pct: number, stepKey: 'optics' | 'pools' | 'shaders' | 'benchmark' | 'arena') => void;
  }): Promise<{
    recommendedPreset: GraphicsQualityPreset;
    avgFrameMs: number;
    p90FrameMs: number;
    fromCache: boolean;
  } | null> {
    if (this.destroyed) return null;
    const report = (pct: number, stepKey: 'optics' | 'pools' | 'shaders' | 'benchmark' | 'arena') => {
      params.onProgress?.(Math.max(0, Math.min(100, Math.round(pct))), stepKey);
    };

    // 1. Bake optical flare atlas + fog noise + initial arena floor
    report(10, 'optics');
    await this.yieldAnimationFrame();
    if (this.destroyed) return null;
    this.ensureBakedGlobalTextures();

    const texKey = `${params.biome.id}:${params.arenaId}`;
    if (!this.floorTexCache.has(texKey)) {
      const tex = createSlabFloorTexture(params.biome, params.arenaId);
      this.floorTexCache.set(texKey, tex);
    }
    report(26, 'pools');
    await this.yieldAnimationFrame();
    if (this.destroyed) return null;

    // 2. Step through all 3 gameplay pool stages smoothly across frames
    const stageTargets = [38, 52, 66];
    let stageIdx = 0;
    while (this.bootStage < 3 && !this.destroyed) {
      this.stepDeferredBoot();
      report(stageTargets[Math.min(stageIdx, stageTargets.length - 1)], 'pools');
      stageIdx++;
      await this.yieldAnimationFrame();
    }
    if (this.destroyed) return null;

    // Re-bind baked flare texture now that stage 1 created flareShaderMat
    this.ensureBakedGlobalTextures();

    // 3. Pre-compile WebGL programs to eliminate mid-combat shader compilation hitches
    if (!this.precompiledShaders) {
      report(76, 'shaders');
      await this.yieldAnimationFrame();
      if (this.destroyed) return null;
      this.precompileAllShaders();
      this.precompiledShaders = true;
    }

    // 4. Auto GPU calibration (cache-first unless forced via "Recalibrer")
    if (params.runAutoBenchmark) {
      const fp = this.getGpuFingerprint();
      if (!params.forceBenchmark) {
        const cached = loadCachedGpuBenchmark(fp);
        if (cached) {
          report(100, 'benchmark');
          return {
            recommendedPreset: cached.preset,
            avgFrameMs: cached.avgFrameMs,
            p90FrameMs: cached.p90FrameMs,
            fromCache: true,
          };
        }
      }
      report(86, 'benchmark');
      await this.yieldAnimationFrame();
      if (this.destroyed) return null;
      const bench = await this.runGpuMicroBenchmark();
      if (this.destroyed) return null;
      saveCachedGpuBenchmark({
        preset: bench.recommendedPreset,
        avgFrameMs: bench.avgFrameMs,
        p90FrameMs: bench.p90FrameMs,
        gpuFingerprint: fp,
        timestampMs: Date.now(),
      });
      report(100, 'benchmark');
      return { ...bench, fromCache: false };
    }

    report(100, 'shaders');
    return null;
  }

  /**
   * Pre-bakes procedural textures & shaders for a target arena before entering combat.
   * Returns true if baking ran, false if the arena was already cached (instant).
   */
  public async prepareArenaAssets(
    biome: ClayBiome,
    arenaId: SpawnArenaId,
    onProgress?: (pct: number) => void
  ): Promise<boolean> {
    if (this.destroyed) return false;
    const texKey = `${biome.id}:${arenaId}`;
    const needsBake = !this.floorTexCache.has(texKey);
    if (!needsBake && this.bootStage >= 3) {
      this.applyBiome(biome, arenaId);
      return false;
    }

    onProgress?.(18);
    await this.yieldAnimationFrame();
    if (this.destroyed) return false;

    this.ensureGameplayPoolsReady();
    this.ensureBakedGlobalTextures();
    onProgress?.(46);
    await this.yieldAnimationFrame();
    if (this.destroyed) return false;

    if (!this.floorTexCache.has(texKey)) {
      const nextTex = createSlabFloorTexture(biome, arenaId);
      this.floorTexCache.set(texKey, nextTex);
    }
    onProgress?.(78);
    await this.yieldAnimationFrame();
    if (this.destroyed) return false;

    this.applyBiome(biome, arenaId);
    try {
      this.renderer.compile(this.scene, this.camera);
    } catch {
      // Ignore WebGL compile edge cases on restricted drivers
    }
    onProgress?.(100);
    await this.yieldAnimationFrame();
    return true;
  }

  private precompileAllShaders(): void {
    try {
      const prevFogVis = this.fogOverlayMesh.visible;
      const prevFloorVis = this.floorMesh.visible;
      const prevHoles = this.floorHoleUniforms.uHolesEnabled.value;

      this.fogOverlayMesh.visible = true;
      this.floorMesh.visible = true;

      this.renderer.compile(this.scene, this.camera);
      if (this.postScene && this.postCamera) {
        this.renderer.compile(this.postScene, this.postCamera);
      }

      this.fogOverlayMesh.visible = prevFogVis;
      this.floorMesh.visible = prevFloorVis;
      this.floorHoleUniforms.uHolesEnabled.value = prevHoles;
    } catch {
      // Non-fatal on limited WebGL contexts
    }
  }

  /**
   * Executes a calibrated ~16-frame GPU stress micro-benchmark using the real scene &
   * post-processing target (when available) so Auto mode selects the right preset up-front.
   */
  public async runGpuMicroBenchmark(): Promise<{
    recommendedPreset: GraphicsQualityPreset;
    avgFrameMs: number;
    p90FrameMs: number;
  }> {
    if (this.isSoftwareGl || this.safeMode) {
      return { recommendedPreset: 'ultra_low', avgFrameMs: 45, p90FrameMs: 55 };
    }

    const gl = this.renderer.getContext();
    const prevDpr = this.renderer.getPixelRatio();
    const prevFogVis = this.fogOverlayMesh.visible;
    const prevBakedFlare = this.flareShaderMat?.uniforms.uUseBaked.value ?? 0;
    const prevFloorDetail = this.floorHoleUniforms.uFloorDetail.value;

    // Benchmark at a standardized 1.0x reference DPR with representative active shaders
    const refDpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 1.25);
    this.applyCanvasDprForCurrentFrame(refDpr);
    this.fogOverlayMesh.visible = true;
    this.floorHoleUniforms.uFloorDetail.value = 1;
    if (this.flareShaderMat) this.flareShaderMat.uniforms.uUseBaked.value = 0;

    const samples: number[] = [];
    const TOTAL_PASSES = 14;
    this.benchmarkingFpsSuppress = true;

    // 2 warmup passes to flush pipeline state
    for (let w = 0; w < 2; w++) {
      this.presentFrame(w * 0.016, 0.35, 0, 0, 0, 0);
      if (gl && typeof gl.finish === 'function') gl.finish();
    }

    for (let i = 0; i < TOTAL_PASSES; i++) {
      if (this.destroyed) break;
      const t0 = performance.now();
      // Render 2 full passes per slice to emulate mid-late wave combat fragment + post-FX load
      this.presentFrame(i * 0.016, 0.4, 0, 0, 0, 0);
      this.presentFrame(i * 0.016 + 0.008, 0.25, 0, 0, 0, 0);
      if (gl && typeof gl.finish === 'function') gl.finish();
      const elapsed = (performance.now() - t0) * 0.5;
      if (elapsed > 0.05 && elapsed < 250) {
        samples.push(elapsed);
      }
      if (i % 3 === 2) {
        await this.yieldAnimationFrame();
      }
    }

    // Restore original state & reset FPS sample window so benchmark passes don't skew live FPS
    this.benchmarkingFpsSuppress = false;
    this.fpsSampleTime = 0;
    this.frameCount = 0;
    this.lastPresentMs = 0;
    this.fogOverlayMesh.visible = prevFogVis;
    this.floorHoleUniforms.uFloorDetail.value = prevFloorDetail;
    if (this.flareShaderMat) this.flareShaderMat.uniforms.uUseBaked.value = prevBakedFlare;
    this.applyCanvasDprForCurrentFrame(prevDpr);

    if (samples.length === 0) {
      const fallback = detectDefaultGraphicsQuality(this.isSoftwareGl, this.isMobileDevice);
      return { recommendedPreset: fallback, avgFrameMs: 14, p90FrameMs: 18 };
    }

    const sorted = [...samples].sort((a, b) => a - b);
    // Trim top & bottom outlier for noise immunity
    const trimmed = sorted.length >= 6 ? sorted.slice(1, sorted.length - 1) : sorted;
    const avgFrameMs = trimmed.reduce((a, b) => a + b, 0) / trimmed.length;
    const p90FrameMs = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.9))] ?? avgFrameMs;
    const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency ?? 8 : 8;
    const mem =
      typeof navigator !== 'undefined'
        ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8
        : 8;

    const recommendedPreset = evaluateGpuBenchmark({
      avgFrameMs,
      p90FrameMs,
      isSoftwareGl: this.isSoftwareGl,
      isMobile: this.isMobileDevice,
      hardwareCores: cores,
      deviceMemoryGb: mem,
      gpuFingerprint: this.getGpuFingerprint(),
    });

    return { recommendedPreset, avgFrameMs, p90FrameMs };
  }

  private initGameplayStage1(): void {
    const instancedToonMat = new THREE.MeshToonMaterial({
      color: 0xffffff,
      gradientMap: this.toonGradient,
    });
    const enemyFractureMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.18,
      roughness: 0.58,
      envMapIntensity: 0.42,
      flatShading: true,
    });
    attachFractureShader(enemyFractureMat, {
      instanced: true,
      timeUniform: this.fractureTimeUniform,
    });

    this.bossWhiteMat = new THREE.MeshToonMaterial({
      color: 0xf4f4f2,
      gradientMap: this.toonGradient,
    });
    this.bossBodyMat = new THREE.MeshToonMaterial({
      color: 0x2c2e34,
      gradientMap: this.toonGradient,
    });
    attachFractureShader(this.bossBodyMat, {
      instanced: false,
      bossFractureUniform: this.bossFractureUniform,
      bossGlitchUniform: this.bossGlitchUniform,
      timeUniform: this.fractureTimeUniform,
    });

    const lightSteelMat = new THREE.MeshToonMaterial({
      color: 0xd4d5d8,
      gradientMap: this.toonGradient,
    });
    this.bossLightMat = lightSteelMat;
    const seedBossRig = this.buildBossRig('boss_architect');
    seedBossRig.group.visible = false;
    this.bossRigPool.push(seedBossRig);

    // Craters, Barriers, and Monolith/Boss Organic Ground Fractures
    this.monolithCrackMat = createMonolithCrackMaterial();
    const monolithCrackGeo = new THREE.PlaneGeometry(1, 1);
    monolithCrackGeo.rotateX(-Math.PI / 2);
    this.monolithCrackPool = this.createSimplePool(monolithCrackGeo, this.monolithCrackMat, 64);
    this.monolithCrackPool.setColorAt(0, new THREE.Color(0xffffff));
    this.monolithCrackPool.renderOrder = 3;

    const craterGeo = new THREE.PlaneGeometry(2, 2);
    craterGeo.rotateX(-Math.PI / 2);
    this.craterPool = this.createSimplePool(craterGeo, this.monolithCrackMat, 24);
    this.craterPool.setColorAt(0, new THREE.Color(0xffffff));
    this.craterPool.renderOrder = 3;

    const barrierGeo = new THREE.BoxGeometry(1.05, 2.8, 0.82);
    const barrierMat = new THREE.MeshToonMaterial({ color: 0x3f3f46, gradientMap: this.toonGradient });
    const barrierOutlineMat = this.outlineMat.clone();
    const attachBarrierFloorClip = (mat: THREE.Material, key: string) => {
      mat.customProgramCacheKey = () => key;
      mat.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying float vBarrierWorldY;')
          .replace(
            '#include <project_vertex>',
            `#include <project_vertex>
            {
              vec4 bwPos = vec4(transformed, 1.0);
              #ifdef USE_INSTANCING
                bwPos = instanceMatrix * bwPos;
              #endif
              bwPos = modelMatrix * bwPos;
              vBarrierWorldY = bwPos.y;
            }`
          );
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vBarrierWorldY;')
          .replace('void main() {', 'void main() {\n  if (vBarrierWorldY < -0.01) discard;');
      };
    };
    attachBarrierFloorClip(barrierMat, 'barrier_floor_clip_main_v1');
    attachBarrierFloorClip(barrierOutlineMat, 'barrier_floor_clip_outline_v1');
    this.disposableMats.push(barrierOutlineMat);
    this.barrierPool = this.createOutlinedPool(barrierGeo, barrierMat, 48, 0.14, true, barrierOutlineMat);

    // 4 Procedural Chimera Architectural Crown Pools
    const chimeraCrownMat = new THREE.MeshToonMaterial({
      color: 0xffffff,
      gradientMap: this.toonGradient,
    });
    const crownTorusGeo = toFlatGeometry(new THREE.TorusGeometry(0.76, 0.14, 5, 10));
    crownTorusGeo.rotateX(Math.PI / 2);
    const crownHaloGeo = toFlatGeometry(new THREE.CylinderGeometry(0.82, 0.82, 0.2, 6, 1, true));
    const crownSpireGeo = toFlatGeometry(new THREE.OctahedronGeometry(0.54, 0));
    crownSpireGeo.scale(1.25, 0.65, 1.25);
    const crownBladesGeo = createMerkabaStarGeometry(0.68);
    this.chimeraCrownPools = {
      torus: this.createOutlinedPool(crownTorusGeo, chimeraCrownMat, MAX_CHIMERA_CROWNS, 0.1, false),
      halo: this.createOutlinedPool(crownHaloGeo, chimeraCrownMat, MAX_CHIMERA_CROWNS, 0.1, false),
      crown: this.createOutlinedPool(crownSpireGeo, chimeraCrownMat, MAX_CHIMERA_CROWNS, 0.1, false),
      blades: this.createOutlinedPool(crownBladesGeo, chimeraCrownMat, MAX_CHIMERA_CROWNS, 0.1, false),
    };

    const shadowGeo = new THREE.PlaneGeometry(1, 1);
    shadowGeo.rotateX(-Math.PI / 2);
    this.shadowPool = this.createSimplePool(shadowGeo, this.sharedContactShadowMat, MAX_SHADOWS);
    const dropShadowMat = this.sharedContactShadowMat.clone();
    dropShadowMat.opacity *= 0.5;
    this.dropShadowPool = this.createSimplePool(shadowGeo, dropShadowMat, MAX_MORTARS);

    // 10 Recognizable Symmetrical Architectural 3D Enemy Polyhedra
    const tetraGeo = toFlatGeometry(new THREE.TetrahedronGeometry(0.72, 0));
    const gemRaw = new THREE.OctahedronGeometry(0.72, 0);
    gemRaw.scale(0.84, 1.32, 0.84);
    const octaGeo = toFlatGeometry(gemRaw);
    const cubeGeo = toFlatGeometry(new THREE.BoxGeometry(1.26, 1.26, 1.26));
    const hollowTriGeo = createHollowTriangleGeometry();
    const octaPrismGeo = createOctaPrismGeometry();
    const starGeo = createMerkabaStarGeometry(0.78);
    const dodecaGeo = toFlatGeometry(new THREE.CylinderGeometry(0.95, 0.95, 1.12, 6));
    const obeliskGeo = toFlatGeometry(new THREE.CylinderGeometry(0.46, 0.96, 2.75, 4));
    const torusGeo = toFlatGeometry(new THREE.TorusGeometry(0.92, 0.22, 5, 8));
    const pylonWardenGeo = createPylonWardenGeometry();

    const cubeScoutGeo = toFlatGeometry(new THREE.BoxGeometry(0.92, 0.92, 0.92));
    const hollowCubeGeo = createHollowCubeGeometry();
    const torusDiscRaw = new THREE.TorusGeometry(0.76, 0.21, 5, 10);
    torusDiscRaw.rotateX(Math.PI / 2);
    const torusDiscGeo = toFlatGeometry(torusDiscRaw);
    const gyroTorusGeo = createGyroTorusGeometry();
    const pylonSparkGeo = toFlatGeometry(new THREE.CylinderGeometry(0.16, 0.5, 1.65, 4));
    const prismGeo = hollowTriGeo.clone();
    const orbCasterGeo = octaPrismGeo.clone();
    const hourglassGeo = pylonWardenGeo.clone();
    hourglassGeo.scale(0.84, 0.82, 0.84);

    const cubeFortGeo = createCubeFortGeometry();
    const tetraLaserGeo = createTetraLaserGeometry();
    const torusHealerGeo = createTorusHealerGeometry();
    const octaSummonerGeo = createOctaSummonerGeometry();
    const octaShielderGeo = createOctaShielderGeometry();
    const pylonTeslaGeo = createPylonTeslaGeometry();
    const pylonAmplifierGeo = createPylonAmplifierGeometry();
    const chronoWardenGeo = createHourglassWardenGeometry();
    const chronoSniperGeo = createHourglassSniperGeometry();
    const chronoLancerGeo = createHourglassLancerGeometry();
    const chronoPhantomGeo = createHourglassPhantomGeometry();
    const chronoDialistGeo = createHourglassDialistGeometry();
    const chronoEchoGeo = createHourglassEchoGeometry();

    this.enemyPools = {
      tetra_dart: this.createOutlinedPool(tetraGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.195, true),
      octa_drone: this.createOutlinedPool(octaGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.19, true),
      cube_heavy: this.createOutlinedPool(cubeGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.175, true),
      prism_turret: this.createOutlinedPool(prismGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.175, true),
      orb_caster: this.createOutlinedPool(orbCasterGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.17, true),
      spike_star: this.createOutlinedPool(starGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.175, true),
      dodeca_guard: this.createOutlinedPool(dodecaGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.175, true),
      obelisk_colossus: this.createOutlinedPool(obeliskGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.195, true),
      torus_weaver: this.createOutlinedPool(torusGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.155, true),
      chrono_sentinel: this.createOutlinedPool(hourglassGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.175, true),
      cube_scout: this.createOutlinedPool(cubeScoutGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.185, true),
      cube_artillery: this.createOutlinedPool(hollowCubeGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.165, true),
      cube_fort: this.createOutlinedPool(cubeFortGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.155, true),
      tetra_archer: this.createOutlinedPool(hollowTriGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.165, true),
      tetra_laser: this.createOutlinedPool(tetraLaserGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.165, true),
      torus_disc: this.createOutlinedPool(torusDiscGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.17, true),
      torus_sentinel: this.createOutlinedPool(gyroTorusGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.155, true),
      torus_healer: this.createOutlinedPool(torusHealerGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.15, true),
      octa_prism: this.createOutlinedPool(octaPrismGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.175, true),
      octa_summoner: this.createOutlinedPool(octaSummonerGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.165, true),
      octa_shielder: this.createOutlinedPool(octaShielderGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.165, true),
      pylon_spark: this.createOutlinedPool(pylonSparkGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.185, true),
      pylon_warden: this.createOutlinedPool(pylonWardenGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.175, true),
      pylon_tesla: this.createOutlinedPool(pylonTeslaGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.165, true),
      pylon_amplifier: this.createOutlinedPool(pylonAmplifierGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.16, true),
      chrono_warden: this.createOutlinedPool(chronoWardenGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.165, true),
      chrono_sniper: this.createOutlinedPool(chronoSniperGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.165, true),
      chrono_lancer: this.createOutlinedPool(chronoLancerGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.165, true),
      chrono_phantom: this.createOutlinedPool(chronoPhantomGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.165, true),
      chrono_dialist: this.createOutlinedPool(chronoDialistGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.165, true),
      chrono_echo: this.createOutlinedPool(chronoEchoGeo, enemyFractureMat, MAX_ENEMY_PER_TYPE, 0.165, true),
    };

    const attachAttr = (
      pool: OutlinedInstancedPool,
      attrName: string
    ): THREE.InstancedBufferAttribute => {
      const attr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_ENEMY_PER_TYPE), 1);
      attr.setUsage(THREE.DynamicDrawUsage);
      pool.main.geometry.setAttribute(attrName, attr);
      return attr;
    };
    this.enemyFractureAttrs = {
      tetra_dart: attachAttr(this.enemyPools.tetra_dart, 'aFracture'),
      octa_drone: attachAttr(this.enemyPools.octa_drone, 'aFracture'),
      cube_heavy: attachAttr(this.enemyPools.cube_heavy, 'aFracture'),
      prism_turret: attachAttr(this.enemyPools.prism_turret, 'aFracture'),
      orb_caster: attachAttr(this.enemyPools.orb_caster, 'aFracture'),
      spike_star: attachAttr(this.enemyPools.spike_star, 'aFracture'),
      dodeca_guard: attachAttr(this.enemyPools.dodeca_guard, 'aFracture'),
      obelisk_colossus: attachAttr(this.enemyPools.obelisk_colossus, 'aFracture'),
      torus_weaver: attachAttr(this.enemyPools.torus_weaver, 'aFracture'),
      chrono_sentinel: attachAttr(this.enemyPools.chrono_sentinel, 'aFracture'),
      cube_scout: attachAttr(this.enemyPools.cube_scout, 'aFracture'),
      cube_artillery: attachAttr(this.enemyPools.cube_artillery, 'aFracture'),
      cube_fort: attachAttr(this.enemyPools.cube_fort, 'aFracture'),
      tetra_archer: attachAttr(this.enemyPools.tetra_archer, 'aFracture'),
      tetra_laser: attachAttr(this.enemyPools.tetra_laser, 'aFracture'),
      torus_disc: attachAttr(this.enemyPools.torus_disc, 'aFracture'),
      torus_sentinel: attachAttr(this.enemyPools.torus_sentinel, 'aFracture'),
      torus_healer: attachAttr(this.enemyPools.torus_healer, 'aFracture'),
      octa_prism: attachAttr(this.enemyPools.octa_prism, 'aFracture'),
      octa_summoner: attachAttr(this.enemyPools.octa_summoner, 'aFracture'),
      octa_shielder: attachAttr(this.enemyPools.octa_shielder, 'aFracture'),
      pylon_spark: attachAttr(this.enemyPools.pylon_spark, 'aFracture'),
      pylon_warden: attachAttr(this.enemyPools.pylon_warden, 'aFracture'),
      pylon_tesla: attachAttr(this.enemyPools.pylon_tesla, 'aFracture'),
      pylon_amplifier: attachAttr(this.enemyPools.pylon_amplifier, 'aFracture'),
      chrono_warden: attachAttr(this.enemyPools.chrono_warden, 'aFracture'),
      chrono_sniper: attachAttr(this.enemyPools.chrono_sniper, 'aFracture'),
      chrono_lancer: attachAttr(this.enemyPools.chrono_lancer, 'aFracture'),
      chrono_phantom: attachAttr(this.enemyPools.chrono_phantom, 'aFracture'),
      chrono_dialist: attachAttr(this.enemyPools.chrono_dialist, 'aFracture'),
      chrono_echo: attachAttr(this.enemyPools.chrono_echo, 'aFracture'),
    };
    this.enemyGlitchAttrs = {
      tetra_dart: attachAttr(this.enemyPools.tetra_dart, 'aGlitch'),
      octa_drone: attachAttr(this.enemyPools.octa_drone, 'aGlitch'),
      cube_heavy: attachAttr(this.enemyPools.cube_heavy, 'aGlitch'),
      prism_turret: attachAttr(this.enemyPools.prism_turret, 'aGlitch'),
      orb_caster: attachAttr(this.enemyPools.orb_caster, 'aGlitch'),
      spike_star: attachAttr(this.enemyPools.spike_star, 'aGlitch'),
      dodeca_guard: attachAttr(this.enemyPools.dodeca_guard, 'aGlitch'),
      obelisk_colossus: attachAttr(this.enemyPools.obelisk_colossus, 'aGlitch'),
      torus_weaver: attachAttr(this.enemyPools.torus_weaver, 'aGlitch'),
      chrono_sentinel: attachAttr(this.enemyPools.chrono_sentinel, 'aGlitch'),
      cube_scout: attachAttr(this.enemyPools.cube_scout, 'aGlitch'),
      cube_artillery: attachAttr(this.enemyPools.cube_artillery, 'aGlitch'),
      cube_fort: attachAttr(this.enemyPools.cube_fort, 'aGlitch'),
      tetra_archer: attachAttr(this.enemyPools.tetra_archer, 'aGlitch'),
      tetra_laser: attachAttr(this.enemyPools.tetra_laser, 'aGlitch'),
      torus_disc: attachAttr(this.enemyPools.torus_disc, 'aGlitch'),
      torus_sentinel: attachAttr(this.enemyPools.torus_sentinel, 'aGlitch'),
      torus_healer: attachAttr(this.enemyPools.torus_healer, 'aGlitch'),
      octa_prism: attachAttr(this.enemyPools.octa_prism, 'aGlitch'),
      octa_summoner: attachAttr(this.enemyPools.octa_summoner, 'aGlitch'),
      octa_shielder: attachAttr(this.enemyPools.octa_shielder, 'aGlitch'),
      pylon_spark: attachAttr(this.enemyPools.pylon_spark, 'aGlitch'),
      pylon_warden: attachAttr(this.enemyPools.pylon_warden, 'aGlitch'),
      pylon_tesla: attachAttr(this.enemyPools.pylon_tesla, 'aGlitch'),
      pylon_amplifier: attachAttr(this.enemyPools.pylon_amplifier, 'aGlitch'),
      chrono_warden: attachAttr(this.enemyPools.chrono_warden, 'aGlitch'),
      chrono_sniper: attachAttr(this.enemyPools.chrono_sniper, 'aGlitch'),
      chrono_lancer: attachAttr(this.enemyPools.chrono_lancer, 'aGlitch'),
      chrono_phantom: attachAttr(this.enemyPools.chrono_phantom, 'aGlitch'),
      chrono_dialist: attachAttr(this.enemyPools.chrono_dialist, 'aGlitch'),
      chrono_echo: attachAttr(this.enemyPools.chrono_echo, 'aGlitch'),
    };

    this.liquidMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const liquidGeo = new THREE.SphereGeometry(0.28, 10, 6);
    const crystalOutlineMat = new THREE.MeshBasicMaterial({
      color: 0x94a3b8,
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.56,
    });
    this.crystalPool = this.createOutlinedPool(
      liquidGeo,
      this.liquidMat,
      MAX_CRYSTALS,
      0.13,
      false,
      crystalOutlineMat
    );
    this.crystalPool.main.setColorAt(0, LIQUID_BLACK);

    this.shardPools = {
      cube: this.createOutlinedPool(
        toFlatGeometry(new THREE.BoxGeometry(1, 1, 1)),
        instancedToonMat,
        MAX_SHARDS_PER_SHAPE,
        0.13,
        true
      ),
      wedge: this.createOutlinedPool(
        toFlatGeometry(new THREE.TetrahedronGeometry(1, 0)),
        instancedToonMat,
        MAX_SHARDS_PER_SHAPE,
        0.13,
        true
      ),
      slab: this.createOutlinedPool(
        toFlatGeometry(new THREE.BoxGeometry(1.42, 0.36, 1.02)),
        instancedToonMat,
        MAX_SHARDS_PER_SHAPE,
        0.12,
        true
      ),
      prism: this.createOutlinedPool(
        toFlatGeometry(new THREE.CylinderGeometry(0.18, 0.84, 1.32, 3)),
        instancedToonMat,
        MAX_SHARDS_PER_SHAPE,
        0.13,
        true
      ),
    };

    this.disposableMats.push(
      instancedToonMat,
      enemyFractureMat,
      this.bossWhiteMat,
      this.bossBodyMat,
      lightSteelMat,
      this.monolithCrackMat,
      barrierMat,
      chimeraCrownMat,
      dropShadowMat,
      this.liquidMat,
      crystalOutlineMat
    );
  }

  private initGameplayStage2(): void {
    const darkGraphiteMat = new THREE.MeshToonMaterial({
      color: 0x2c2e34,
      gradientMap: this.toonGradient,
    });
    const vortexBlackHoleMat = new THREE.MeshStandardMaterial({
      color: 0x050508,
      emissive: 0x090812,
      emissiveIntensity: 0.35,
      roughness: 0.22,
      metalness: 0.82,
      flatShading: true,
    });
    this.enemyOrbShaderMat = createEnemyEnergyOrbMaterial();

    this.playerLanceMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: this.toonGradient });
    this.playerScytheMat = new THREE.MeshPhysicalMaterial({
      color: 0xeef8ff,
      emissive: 0x67e8f9,
      emissiveIntensity: 0.28,
      roughness: 0.14,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      reflectivity: 0.95,
      transparent: true,
      opacity: 0.88,
      flatShading: true,
      envMapIntensity: 1.6,
    });
    this.scytheOutlineMat = new THREE.MeshBasicMaterial({
      color: 0x09090b,
      side: THREE.BackSide,
    });
    this.playerDiscMat = new THREE.MeshToonMaterial({ color: 0xe4e4e7, gradientMap: this.toonGradient });
    this.starBoomerangMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: this.toonGradient });
    this.tesseractMineMat = new THREE.MeshToonMaterial({ color: 0x7c3aed, emissive: 0x7c3aed, emissiveIntensity: 0.28, gradientMap: this.toonGradient });
    this.playerOrbitMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: this.toonGradient });

    injectChromaticRefraction(this.playerLanceMat);
    injectChromaticRefraction(this.playerDiscMat);
    injectChromaticRefraction(this.playerOrbitMat);
    injectChromaticRefraction(this.starBoomerangMat);
    injectChromaticRefraction(this.tesseractMineMat);
    this.playerFamiliarMat = new THREE.MeshToonMaterial({ color: 0xf4f4f2, gradientMap: this.toonGradient });
    this.playerFamiliarBoltMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.playerPylonMat = new THREE.MeshToonMaterial({ color: 0x3f3f46, gradientMap: this.toonGradient });
    this.playerPylonOrbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    this.beamShaderMat = createPrismaticBeamMaterial();
    this.lanceTrailMat = createLanceTrailMaterial();
    this.cubeTrailMat = createCubeTrailMaterial();
    this.scytheGhostMat = createScytheGhostMaterial();
    this.scytheSlashMat = createScytheSlashMaterial();
    this.whipSlashMat = createWhipSlashMaterial();
    this.whipScarGroundMat = createWhipScarGroundMaterial();
    this.whipScarLightMat = createWhipLightStreamMaterial();
    this.pendulumBreachGroundMat = createPendulumBreachGroundMaterial();
    this.pendulumBreachSlashMat = createPendulumBreachSlashMaterial();
    this.trailCurtainMat = createTrailCurtainMaterial();
    this.luminousOrbMat = createLuminousOrbMaterial();
    this.vortexRingMat = createVortexRingMaterial();
    this.ringShaderMat = createPrismaticRingMaterial();
    this.sphereWaveShaderMat = createSphereWaveMaterial();
    this.arcShaderMat = createLightningShaderMaterial();
    this.telegraphShaderMat = createEnemyTelegraphMaterial();
    this.flareShaderMat = createFlareMaterial();
    if (this.bakedFlareTex) {
      this.flareShaderMat.uniforms.tBakedFlare.value = this.bakedFlareTex;
      this.flareShaderMat.uniforms.uUseBaked.value = this.qualityConfig.bakedOpticalFlares ? 1.0 : 0.0;
    }

    this.shieldRingMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.slamTelegraphMat = createBossSlamTelegraphMaterial();
    this.mortarTelegraphMat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.46,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    // Architectural 4D Colored Mini-Tesseract Powerup Pools
    this.relicColoredMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.relicHaloMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const relicCoreGeo = new THREE.OctahedronGeometry(0.24, 0);
    const relicHaloGeo = new THREE.RingGeometry(0.76, 0.9, 4);
    relicHaloGeo.rotateX(-Math.PI / 2);
    this.disposableGeos.push(relicCoreGeo, relicHaloGeo);
    this.disposableMats.push(this.relicColoredMat, this.relicHaloMat);

    this.relicEdgeInst = new THREE.InstancedMesh(
      this.sharedStrutGeo,
      this.relicColoredMat,
      MAX_RELICS * 32
    );
    this.relicEdgeInst.count = 0;
    this.relicEdgeInst.frustumCulled = false;
    this.relicEdgeInst.setColorAt(0, RELIC_WHITE);

    this.relicCoreInst = new THREE.InstancedMesh(
      relicCoreGeo,
      this.relicColoredMat,
      MAX_RELICS
    );
    this.relicCoreInst.count = 0;
    this.relicCoreInst.frustumCulled = false;
    this.relicCoreInst.setColorAt(0, RELIC_WHITE);

    this.relicHaloInst = new THREE.InstancedMesh(
      relicHaloGeo,
      this.relicHaloMat,
      MAX_RELICS
    );
    this.relicHaloInst.count = 0;
    this.relicHaloInst.frustumCulled = false;
    this.relicHaloInst.renderOrder = 3;
    this.relicHaloInst.setColorAt(0, RELIC_WHITE);
    this.scene.add(this.relicEdgeInst, this.relicCoreInst, this.relicHaloInst);

    const lanceGeo = createHexGemLanceGeometry();
    this.lancePool = this.createOutlinedPool(
      lanceGeo,
      this.playerLanceMat,
      MAX_LANCES,
      0.085,
      true
    );

    const lanceTrailGeo = new THREE.PlaneGeometry(1, 1);
    lanceTrailGeo.rotateX(-Math.PI / 2);
    this.lanceTrailPool = this.createSimplePool(lanceTrailGeo, this.lanceTrailMat, MAX_LANCE_TRAILS);

    const whiteCubeGeo = createChamferedCubeGeometry(0.42);
    const whiteCubeMat = new THREE.MeshToonMaterial({
      color: 0xffffff,
      gradientMap: this.toonGradient,
    });
    this.cubePool = this.createOutlinedPool(whiteCubeGeo, whiteCubeMat, MAX_CUBES, 0.08, true);
    this.cubeTrailPool = this.createSimplePool(lanceTrailGeo, this.cubeTrailMat, MAX_CUBES);
    this.cubeTrailPool.renderOrder = 3;

    const scytheGeo = createAegisSpikeGeometry();
    this.scythePool = this.createOutlinedPool(
      scytheGeo,
      this.playerScytheMat,
      MAX_SCYTHES,
      0.024,
      true,
      this.scytheOutlineMat
    );
    this.scytheGhostPool = this.createSimplePool(
      scytheGeo.clone(),
      this.scytheGhostMat,
      MAX_SCYTHE_GHOSTS
    );
    this.scytheGhostPool.setColorAt(0, new THREE.Color(0xffffff));
    this.scytheGhostPool.renderOrder = 6;

    const scytheSlashGeo = new THREE.PlaneGeometry(2.8, 2.8);
    scytheSlashGeo.rotateX(-Math.PI / 2);
    this.scytheSlashPool = this.createSimplePool(scytheSlashGeo, this.scytheSlashMat, MAX_SCYTHES);
    this.scytheSlashPool.setColorAt(0, new THREE.Color(0xffffff));
    this.scytheSlashPool.renderOrder = 7;

    const deathSpikeGeo = new THREE.ConeGeometry(0.18, 1.0, 4);
    deathSpikeGeo.translate(0, 0.5, 0);
    const deathSpikeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    });
    this.deathSpikePool = this.createSimplePool(deathSpikeGeo, deathSpikeMat, 32);
    this.deathSpikePool.renderOrder = 10;

    const whipGeo = new THREE.PlaneGeometry(1, 1);
    whipGeo.rotateX(-Math.PI / 2);
    this.whipPool = this.createSimplePool(whipGeo, this.whipSlashMat, MAX_WHIPS);
    this.whipPool.setColorAt(0, new THREE.Color(0xffffff));
    this.whipPool.renderOrder = 8;

    const whipScarGroundGeo = new THREE.PlaneGeometry(1, 1);
    whipScarGroundGeo.rotateX(-Math.PI / 2);
    this.whipScarGroundPool = this.createSimplePool(
      whipScarGroundGeo,
      this.whipScarGroundMat,
      MAX_WHIPS
    );
    this.whipScarGroundPool.setColorAt(0, new THREE.Color(0xffffff));
    this.whipScarGroundPool.renderOrder = 3;

    const whipLightGeo = createWhipLightCurtainGeometry();
    this.whipScarLightPool = this.createSimplePool(
      whipLightGeo,
      this.whipScarLightMat,
      MAX_WHIPS
    );
    this.whipScarLightPool.setColorAt(0, new THREE.Color(0xffffff));
    this.whipScarLightPool.renderOrder = 7;

    const pendulumBreachGroundGeo = new THREE.PlaneGeometry(1, 1);
    pendulumBreachGroundGeo.rotateX(-Math.PI / 2);
    this.pendulumBreachGroundPool = this.createSimplePool(
      pendulumBreachGroundGeo,
      this.pendulumBreachGroundMat,
      MAX_PENDULUM_BREACHES
    );
    this.pendulumBreachGroundPool.setColorAt(0, new THREE.Color(0xffffff));
    this.pendulumBreachGroundPool.renderOrder = 3;

    const pendulumBreachSlashGeo = createWhipLightCurtainGeometry();
    this.pendulumBreachSlashPool = this.createSimplePool(
      pendulumBreachSlashGeo,
      this.pendulumBreachSlashMat,
      MAX_PENDULUM_BREACHES
    );
    this.pendulumBreachSlashPool.setColorAt(0, new THREE.Color(0xffffff));
    this.pendulumBreachSlashPool.renderOrder = 7;

    const trailTileGeo = new THREE.PlaneGeometry(1, 1);
    trailTileGeo.rotateX(-Math.PI / 2);
    this.trailMetaAttr = new THREE.InstancedBufferAttribute(new Float32Array(4), 4);
    this.trailTilePool = this.createSimplePool(trailTileGeo, this.trailGroundMat, 1);
    this.trailTilePool.count = 0;
    this.trailTilePool.visible = false;

    const MAX_TRAIL_RIBBON_NODES = 320;
    for (let s = 0; s < 3; s++) {
      const groundGeo = new THREE.BufferGeometry();
      const groundPosArr = new Float32Array(MAX_TRAIL_RIBBON_NODES * 2 * 3);
      const groundUvArr = new Float32Array(MAX_TRAIL_RIBBON_NODES * 2 * 2);
      const groundStateArr = new Float32Array(MAX_TRAIL_RIBBON_NODES * 2 * 4);
      const groundIndexArr = new Uint16Array((MAX_TRAIL_RIBBON_NODES - 1) * 6);
      for (let i = 0; i < MAX_TRAIL_RIBBON_NODES - 1; i++) {
        const v = i * 2;
        const idx = i * 6;
        groundIndexArr[idx] = v;
        groundIndexArr[idx + 1] = v + 1;
        groundIndexArr[idx + 2] = v + 2;
        groundIndexArr[idx + 3] = v + 1;
        groundIndexArr[idx + 4] = v + 3;
        groundIndexArr[idx + 5] = v + 2;
      }
      const groundPosAttr = new THREE.BufferAttribute(groundPosArr, 3);
      groundPosAttr.setUsage(THREE.DynamicDrawUsage);
      groundGeo.setAttribute('position', groundPosAttr);
      const groundUvAttr = new THREE.BufferAttribute(groundUvArr, 2);
      groundUvAttr.setUsage(THREE.DynamicDrawUsage);
      groundGeo.setAttribute('uv', groundUvAttr);
      const groundStateAttr = new THREE.BufferAttribute(groundStateArr, 4);
      groundStateAttr.setUsage(THREE.DynamicDrawUsage);
      groundGeo.setAttribute('aTrailState', groundStateAttr);
      groundGeo.setIndex(new THREE.BufferAttribute(groundIndexArr, 1));
      groundGeo.setDrawRange(0, 0);

      const groundMesh = new THREE.Mesh(groundGeo, this.trailGroundMat);
      groundMesh.frustumCulled = false;
      groundMesh.renderOrder = 3;
      groundMesh.visible = false;
      this.scene.add(groundMesh);

      this.trailGroundRibbonSlots.push({
        mesh: groundMesh,
        geo: groundGeo,
        posAttr: groundPosAttr,
        uvAttr: groundUvAttr,
        stateAttr: groundStateAttr,
      });

      const curtainGeo = new THREE.BufferGeometry();
      const curtainPosArr = new Float32Array(MAX_TRAIL_RIBBON_NODES * 2 * 3);
      const curtainUvArr = new Float32Array(MAX_TRAIL_RIBBON_NODES * 2 * 2);
      const curtainStateArr = new Float32Array(MAX_TRAIL_RIBBON_NODES * 2 * 4);
      const curtainIndexArr = new Uint16Array((MAX_TRAIL_RIBBON_NODES - 1) * 6);
      for (let i = 0; i < MAX_TRAIL_RIBBON_NODES - 1; i++) {
        const v = i * 2;
        const idx = i * 6;
        curtainIndexArr[idx] = v;
        curtainIndexArr[idx + 1] = v + 1;
        curtainIndexArr[idx + 2] = v + 2;
        curtainIndexArr[idx + 3] = v + 1;
        curtainIndexArr[idx + 4] = v + 3;
        curtainIndexArr[idx + 5] = v + 2;
      }
      const curtainPosAttr = new THREE.BufferAttribute(curtainPosArr, 3);
      curtainPosAttr.setUsage(THREE.DynamicDrawUsage);
      curtainGeo.setAttribute('position', curtainPosAttr);
      const curtainUvAttr = new THREE.BufferAttribute(curtainUvArr, 2);
      curtainUvAttr.setUsage(THREE.DynamicDrawUsage);
      curtainGeo.setAttribute('uv', curtainUvAttr);
      const curtainStateAttr = new THREE.BufferAttribute(curtainStateArr, 4);
      curtainStateAttr.setUsage(THREE.DynamicDrawUsage);
      curtainGeo.setAttribute('aTrailState', curtainStateAttr);
      curtainGeo.setIndex(new THREE.BufferAttribute(curtainIndexArr, 1));
      curtainGeo.setDrawRange(0, 0);

      const curtainMesh = new THREE.Mesh(curtainGeo, this.trailCurtainMat);
      curtainMesh.frustumCulled = false;
      curtainMesh.renderOrder = 7;
      curtainMesh.visible = false;
      this.scene.add(curtainMesh);

      this.trailCurtainRibbonSlots.push({
        mesh: curtainMesh,
        geo: curtainGeo,
        posAttr: curtainPosAttr,
        uvAttr: curtainUvAttr,
        stateAttr: curtainStateAttr,
      });
      this.disposableGeos.push(groundGeo, curtainGeo);
    }

    const discGeo = createSawDiscGeometry();
    this.discPool = this.createOutlinedPool(discGeo, this.playerDiscMat, MAX_DISCS, 0.048, true);

    const boomerangStarGeo = createStarGeometry();
    this.starBoomerangPool = this.createOutlinedPool(
      boomerangStarGeo,
      this.starBoomerangMat,
      MAX_STAR_BOOMERANGS,
      0.075,
      true
    );

    this.starMeteorFireMat = createMeteorFireAuraMaterial();
    const starMeteorFireGeo = new THREE.IcosahedronGeometry(1.0, 2);
    this.disposableGeos.push(starMeteorFireGeo);
    this.starMeteorFirePool = this.createSimplePool(
      starMeteorFireGeo,
      this.starMeteorFireMat,
      MAX_STAR_BOOMERANGS
    );

    const mineGeo = createTesseractMineGeometry();
    this.tesseractMinePool = this.createOutlinedPool(
      mineGeo,
      this.tesseractMineMat,
      MAX_TESSERACT_MINES,
      0.072,
      true
    );

    const mortarGeo = new THREE.BoxGeometry(1.05, 2.8, 0.82);
    this.mortarPool = this.createOutlinedPool(mortarGeo, darkGraphiteMat, MAX_MORTARS, 0.14, true);

    // Sculpted dark-outlined geometric star-dart + luminous inner core for enemy_orb projectiles
    const enemyOrbMat = new THREE.MeshToonMaterial({
      color: 0xffffff,
      gradientMap: this.toonGradient,
      emissive: 0x18181b,
      emissiveIntensity: 0.24,
      fog: false,
    });
    const enemyOrbGeo = createEnemyOrbGeometry();
    this.enemyOrbPool = this.createOutlinedPool(enemyOrbGeo, enemyOrbMat, MAX_ENEMY_ORBS, 0.068, false);
    this.enemyOrbPool.main.renderOrder = 16;
    this.enemyOrbPool.outline.renderOrder = 16;
    this.enemyOrbPool.main.setColorAt(0, new THREE.Color(0x38bdf8));

    const enemyOrbCoreGeo = createEnemyOrbCoreGeometry();
    const enemyOrbCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
    this.enemyOrbCorePool = this.createSimplePool(enemyOrbCoreGeo, enemyOrbCoreMat, MAX_ENEMY_ORBS);
    this.enemyOrbCorePool.castShadow = false;
    this.enemyOrbCorePool.renderOrder = 17;
    this.enemyOrbCorePool.setColorAt(0, new THREE.Color(0xf8fafc));
    this.disposableGeos.push(enemyOrbCoreGeo);
    this.disposableMats.push(enemyOrbMat, enemyOrbCoreMat);

    // Solid glossy/chrome mortar cube with crisp thin dark outline and subtle red hostile glow!
    const enemyLobMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      metalness: 0.9,
      roughness: 0.14,
      emissive: 0xef4444,
      emissiveIntensity: 0.36,
      fog: false,
    });
    const enemyLobGeo = createChamferedCubeGeometry(0.76);
    this.enemyLobPool = this.createOutlinedPool(enemyLobGeo, enemyLobMat, MAX_ENEMY_LOBS, 0.055, false);
    this.enemyLobPool.main.renderOrder = 16;
    this.enemyLobPool.main.setColorAt(0, new THREE.Color(0xf8fafc));
    this.disposableMats.push(enemyLobMat);

    const enemyArrowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
    const enemyArrowGeo = createEnemyArrowGeometry();
    this.enemyArrowPool = this.createOutlinedPool(enemyArrowGeo, enemyArrowMat, MAX_ENEMY_ARROWS, 0.08, false);
    this.enemyArrowPool.main.renderOrder = 16;
    this.enemyArrowPool.main.setColorAt(0, new THREE.Color(0xf59e0b));
    this.disposableMats.push(enemyArrowMat);

    // Sleek tapered feathered geometric energy wake behind hostile projectiles
    const enemyWakeGeo = createEnemyWakeGeometry();
    this.enemyProjWakeMat = createEnemyProjWakeMaterial();
    this.enemyProjTrailPool = this.createSimplePool(enemyWakeGeo, this.enemyProjWakeMat, MAX_ENEMY_PROJ_TRAILS);
    this.enemyProjTrailPool.renderOrder = 15;
    this.enemyProjTrailPool.setColorAt(0, new THREE.Color(0x38bdf8));
    this.disposableGeos.push(enemyWakeGeo);
    this.disposableMats.push(this.enemyProjWakeMat);

    // Spiraling energy motes drawn inside hollow enemy cages during ~1.0s telegraph charge
    const chargeMoteGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
    const chargeMoteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.enemyChargeMotePool = this.createSimplePool(chargeMoteGeo, chargeMoteMat, MAX_CHARGE_MOTES);
    this.enemyChargeMotePool.renderOrder = 7;
    this.enemyChargeMotePool.setColorAt(0, new THREE.Color(0xffffff));
    this.disposableMats.push(chargeMoteMat);

    // Ground aura rings for Giant (orange) & Phasic/Esquive (violet) aura carriers
    const auraRingGeo = new THREE.RingGeometry(0.92, 1.0, 40);
    auraRingGeo.rotateX(-Math.PI / 2);
    const auraRingMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.modifierAuraRingPool = this.createSimplePool(auraRingGeo, auraRingMat, MAX_AURA_RINGS);
    this.modifierAuraRingPool.renderOrder = 3;
    this.modifierAuraRingPool.setColorAt(0, new THREE.Color(0xf59e0b));
    this.disposableMats.push(auraRingMat);

    // 4D Architectural Bastion Barrier around player (Tesseract Égide — Cobalt + White + Ink)
    const aegisCrystalGeo = new THREE.OctahedronGeometry(1.98, 0);
    const aegisOuterBoxGeo = new THREE.BoxGeometry(2.96, 2.96, 2.96);
    const aegisOuterEdgeGeo = new THREE.EdgesGeometry(aegisOuterBoxGeo);
    aegisOuterBoxGeo.dispose();
    const aegisInnerBoxGeo = new THREE.BoxGeometry(2.08, 2.08, 2.08);
    const aegisInnerEdgeGeo = new THREE.EdgesGeometry(aegisInnerBoxGeo);
    aegisInnerBoxGeo.dispose();
    const aegisFloorBoxGeo = new THREE.BoxGeometry(4.18, 0.02, 4.18);
    const aegisFloorEdgeGeo = new THREE.EdgesGeometry(aegisFloorBoxGeo);
    aegisFloorBoxGeo.dispose();

    this.aegisDomeMat = new THREE.MeshBasicMaterial({
      color: 0x2563eb,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.aegisOuterCageMat = new THREE.LineBasicMaterial({
      color: 0x0e0e10,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.aegisInnerCageMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    });
    this.aegisFloorMat = new THREE.LineBasicMaterial({
      color: 0x2563eb,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });

    this.aegisDomeMesh = new THREE.Group();
    const aegisCrystalMesh = new THREE.Mesh(aegisCrystalGeo, this.aegisDomeMat);
    aegisCrystalMesh.renderOrder = 8;
    this.aegisOuterCage = new THREE.LineSegments(aegisOuterEdgeGeo, this.aegisOuterCageMat);
    this.aegisOuterCage.renderOrder = 9;
    this.aegisInnerCage = new THREE.LineSegments(aegisInnerEdgeGeo, this.aegisInnerCageMat);
    this.aegisInnerCage.renderOrder = 10;
    this.aegisFloorFrame = new THREE.LineSegments(aegisFloorEdgeGeo, this.aegisFloorMat);
    this.aegisFloorFrame.position.y = -0.96;
    this.aegisFloorFrame.renderOrder = 6;
    this.aegisDomeMesh.add(aegisCrystalMesh, this.aegisOuterCage, this.aegisInnerCage, this.aegisFloorFrame);
    this.aegisDomeMesh.visible = false;
    this.scene.add(this.aegisDomeMesh);
    this.disposableGeos.push(aegisCrystalGeo, aegisOuterEdgeGeo, aegisInnerEdgeGeo, aegisFloorEdgeGeo);
    this.disposableMats.push(
      this.aegisDomeMat,
      this.aegisOuterCageMat,
      this.aegisInnerCageMat,
      this.aegisFloorMat
    );

    // 4D Architectural Colossus Scale Frame around player (Tesseract Colosse — Orange +50% Weapon Size)
    const colossusBracketPts: number[] = [];
    const cb = 1.95;
    const cl = 0.62;
    const pushSeg = (x0: number, z0: number, x1: number, z1: number) => {
      colossusBracketPts.push(x0, 0, z0, x1, 0, z1);
    };
    pushSeg(-cb, -cb, -cb + cl, -cb);
    pushSeg(-cb, -cb, -cb, -cb + cl);
    pushSeg(cb, -cb, cb - cl, -cb);
    pushSeg(cb, -cb, cb, -cb + cl);
    pushSeg(cb, cb, cb - cl, cb);
    pushSeg(cb, cb, cb, cb - cl);
    pushSeg(-cb, cb, -cb + cl, cb);
    pushSeg(-cb, cb, -cb, cb - cl);
    const colossusOuterGeo = new THREE.BufferGeometry();
    colossusOuterGeo.setAttribute('position', new THREE.Float32BufferAttribute(colossusBracketPts, 3));
    const colossusInnerBoxGeo = new THREE.BoxGeometry(2.55, 0.02, 2.55);
    const colossusInnerGeo = new THREE.EdgesGeometry(colossusInnerBoxGeo);
    colossusInnerBoxGeo.dispose();
    this.colossusOuterMat = new THREE.LineBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.colossusInnerMat = new THREE.LineBasicMaterial({
      color: 0x0e0e10,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.colossusFrameGroup = new THREE.Group();
    this.colossusOuterRing = new THREE.LineSegments(colossusOuterGeo, this.colossusOuterMat);
    this.colossusOuterRing.renderOrder = 6;
    this.colossusInnerRing = new THREE.LineSegments(colossusInnerGeo, this.colossusInnerMat);
    this.colossusInnerRing.renderOrder = 5;
    this.colossusFrameGroup.add(this.colossusOuterRing, this.colossusInnerRing);
    this.colossusFrameGroup.visible = false;
    this.scene.add(this.colossusFrameGroup);
    this.disposableGeos.push(colossusOuterGeo, colossusInnerGeo);
    this.disposableMats.push(this.colossusOuterMat, this.colossusInnerMat);

    // 4D Architectural Singularity Collapse Monoliths (Pooled Obsidian + Magenta for relic_singularity)
    const singCoreGeo = new THREE.BoxGeometry(1.12, 1.12, 1.12);
    const singCoreEdgeGeo = new THREE.EdgesGeometry(singCoreGeo);
    const singCageAGeoSrc = new THREE.BoxGeometry(2.1, 2.1, 2.1);
    const singCageAGeo = new THREE.EdgesGeometry(singCageAGeoSrc);
    singCageAGeoSrc.dispose();
    const singCageBGeoSrc = new THREE.BoxGeometry(1.56, 1.56, 1.56);
    const singCageBGeo = new THREE.EdgesGeometry(singCageBGeoSrc);
    singCageBGeoSrc.dispose();
    const singFloorGeoSrc = new THREE.BoxGeometry(2.0, 0.02, 2.0);
    const singFloorGeo = new THREE.EdgesGeometry(singFloorGeoSrc);
    singFloorGeoSrc.dispose();

    const singCoreMat = new THREE.MeshBasicMaterial({ color: 0x111114 });
    const singCoreEdgeMat = new THREE.LineBasicMaterial({
      color: 0xec4899,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    });
    const singCageAMat = new THREE.LineBasicMaterial({
      color: 0x111114,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    const singCageBMat = new THREE.LineBasicMaterial({
      color: 0xec4899,
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
    });
    const singFloorOuterMat = new THREE.LineBasicMaterial({
      color: 0x111114,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    this.disposableGeos.push(singCoreGeo, singCoreEdgeGeo, singCageAGeo, singCageBGeo, singFloorGeo);
    this.disposableMats.push(singCoreMat, singCoreEdgeMat, singCageAMat, singCageBMat, singFloorOuterMat);

    for (let s = 0; s < 4; s++) {
      const group = new THREE.Group();
      const core = new THREE.Mesh(singCoreGeo, singCoreMat);
      core.renderOrder = 7;
      const coreEdges = new THREE.LineSegments(singCoreEdgeGeo, singCoreEdgeMat);
      coreEdges.scale.setScalar(1.015);
      core.add(coreEdges);
      const cageA = new THREE.LineSegments(singCageAGeo, singCageAMat);
      cageA.renderOrder = 8;
      const cageB = new THREE.LineSegments(singCageBGeo, singCageBMat);
      cageB.renderOrder = 9;
      const floorOuter = new THREE.LineSegments(singFloorGeo, singFloorOuterMat);
      floorOuter.renderOrder = 4;
      const floorInnerMat = new THREE.LineBasicMaterial({
        color: 0xec4899,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      });
      this.disposableMats.push(floorInnerMat);
      const floorInner = new THREE.LineSegments(singFloorGeo, floorInnerMat);
      floorInner.renderOrder = 5;
      group.add(core, cageA, cageB, floorOuter, floorInner);
      group.visible = false;
      this.scene.add(group);
      this.singularityMonoliths.push({
        group,
        core,
        cageA,
        cageB,
        floorOuter,
        floorInner,
        floorInnerMat,
      });
    }

    // Thinned Orbit satellite outline (was 0.055 -> 0.024)
    const orbitGeo = createOrbitSatelliteGeometry();
    this.orbitPool = this.createOutlinedPool(orbitGeo, this.playerOrbitMat, MAX_ORBITS, 0.024, true);

    const famGeo = createFamiliarDroneGeometry();
    this.familiarPool = this.createOutlinedPool(
      famGeo,
      this.playerFamiliarMat,
      MAX_FAMILIARS,
      0.085,
      true
    );
    this.familiarBoltPool = this.createOutlinedPool(
      lanceGeo.clone(),
      this.playerLanceMat,
      MAX_FAMILIAR_BOLTS,
      0.085,
      true
    );

    this.pylonPools = ([1, 2, 3, 4, 5] as const).map((tier) => {
      const geo = createTeslaPylonGeometry(tier);
      return this.createOutlinedPool(geo, this.playerPylonMat, MAX_PYLONS, 0.11 + tier * 0.008, true);
    });

    const pylonOrbGeo = new THREE.SphereGeometry(0.78, 22, 16);
    this.pylonOrbPool = this.createSimplePool(pylonOrbGeo, this.luminousOrbMat, MAX_PYLONS);
    this.pylonOrbPool.renderOrder = 5;

    const vortexCoreGeo = toFlatGeometry(new THREE.IcosahedronGeometry(0.62, 2));
    this.vortexCorePool = this.createOutlinedPool(
      vortexCoreGeo,
      vortexBlackHoleMat,
      MAX_VORTEX,
      0.055,
      false
    );
    const vortexRingGeo = new THREE.PlaneGeometry(2, 2);
    vortexRingGeo.rotateX(-Math.PI / 2);
    this.vortexRingPool = this.createSimplePool(vortexRingGeo, this.vortexRingMat, MAX_VORTEX);
    this.vortexRingPool.setColorAt(0, new THREE.Color(0xffffff));
    this.vortexRingPool.renderOrder = 6;

    const shieldRingGeo = new THREE.RingGeometry(1.44, 1.64, 6);
    shieldRingGeo.rotateX(-Math.PI / 2);
    const shieldBorderGeo = new THREE.RingGeometry(1.37, 1.71, 6);
    shieldBorderGeo.rotateX(-Math.PI / 2);
    const shieldBorderMat = new THREE.MeshBasicMaterial({
      color: 0x18181b,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.disposableGeos.push(shieldRingGeo, shieldBorderGeo);
    this.shieldRingMesh = new THREE.Mesh(shieldRingGeo, this.shieldRingMat);
    const shieldBorderMesh = new THREE.Mesh(shieldBorderGeo, shieldBorderMat);
    shieldBorderMesh.position.y = -0.015;
    shieldBorderMesh.renderOrder = 3;
    this.shieldRingMesh.add(shieldBorderMesh);
    this.shieldRingMesh.visible = false;
    this.shieldRingMesh.renderOrder = 4;
    this.scene.add(this.shieldRingMesh);

    const beamRibbonGeo = new THREE.PlaneGeometry(1, 1);
    beamRibbonGeo.rotateX(-Math.PI / 2);
    this.beamInnerPool = this.createSimplePool(beamRibbonGeo, this.beamShaderMat, MAX_BEAMS);
    this.beamInnerPool.setColorAt(0, new THREE.Color(0xffffff));

    this.arcPool = this.createSimplePool(beamRibbonGeo.clone(), this.arcShaderMat, MAX_ARCS);
    this.arcPool.setColorAt(0, new THREE.Color(0xffffff));

    this.telegraphPool = this.createSimplePool(beamRibbonGeo.clone(), this.telegraphShaderMat, MAX_BEAMS);
    this.telegraphPool.renderOrder = 15;
    this.telegraphShaderMat.fog = false;
    this.telegraphPool.setColorAt(0, new THREE.Color(0xffffff));

    const flareGeo = new THREE.PlaneGeometry(1, 1);
    flareGeo.rotateX(-Math.PI / 2);
    this.beamFlarePool = this.createSimplePool(flareGeo, this.flareShaderMat, MAX_FLARES);
    this.beamFlarePool.setColorAt(0, new THREE.Color(0xffffff));

    const bossSlamPlaneGeo = new THREE.PlaneGeometry(2, 2);
    bossSlamPlaneGeo.rotateX(-Math.PI / 2);
    this.slamTelegraphPool = this.createSimplePool(bossSlamPlaneGeo, this.slamTelegraphMat, 64);
    this.slamTelegraphPool.setColorAt(0, new THREE.Color(0xffffff));
    this.slamTelegraphPool.renderOrder = 4;

    // Octahedron Forcefield diamond-faceted dome (single instanced draw call for all active domes)
    this.forcefieldDomeMat = createForcefieldDomeMaterial();
    const forcefieldDomeGeo = new THREE.IcosahedronGeometry(1.0, 1).toNonIndexed();
    this.forcefieldDomePool = this.createSimplePool(forcefieldDomeGeo, this.forcefieldDomeMat, 16);
    this.forcefieldDomePool.renderOrder = 11;
    this.forcefieldDomePool.setColorAt(0, new THREE.Color(1, 0, 0));

    // Torus Healer Aurora Borealis translucent healing wave curtain
    this.auroraPulseMat = createAuroraPulseMaterial();
    const auroraCylGeo = new THREE.CylinderGeometry(1.0, 0.94, 3.2, 32, 1, true);
    auroraCylGeo.translate(0, 1.6, 0);
    this.auroraPulsePool = this.createSimplePool(auroraCylGeo, this.auroraPulseMat, 16);
    this.auroraPulsePool.renderOrder = 12;
    this.auroraPulsePool.setColorAt(0, new THREE.Color(0.5, 0.5, 0.5));

    // Pylône Tesla 5m stylized octagonal-diamond geometric electric perimeter
    this.teslaZoneMat = createTeslaZoneMaterial();
    const teslaPlaneGeo = new THREE.PlaneGeometry(2, 2);
    teslaPlaneGeo.rotateX(-Math.PI / 2);
    this.teslaZonePool = this.createSimplePool(teslaPlaneGeo, this.teslaZoneMat, 24);
    this.teslaZonePool.renderOrder = 5;
    this.teslaZonePool.setColorAt(0, new THREE.Color(0, 0, 0));

    // Hourglass Sanctum: Rotating 12-hour geometric clock dial for Bulle de Dilatation
    this.chronoDialMat = createChronoDialMaterial();
    const chronoDialGeo = new THREE.PlaneGeometry(2, 2);
    chronoDialGeo.rotateX(-Math.PI / 2);
    this.chronoDialPool = this.createSimplePool(chronoDialGeo, this.chronoDialMat, 24);
    this.chronoDialPool.renderOrder = 6;
    this.chronoDialPool.setColorAt(0, new THREE.Color(1, 0, 0));

    // Hourglass Sanctum: Translucent spectral hologram silhouette for Écho du Passé (2.0s delayed replay)
    const temporalEchoGeo = createHourglassWardenGeometry();
    const temporalEchoMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.temporalEchoPool = this.createSimplePool(temporalEchoGeo, temporalEchoMat, 16);
    this.temporalEchoPool.renderOrder = 13;
    this.temporalEchoPool.setColorAt(0, new THREE.Color(0x38bdf8));

    // Hourglass Sanctum: 1-5 orbiting crystalline charge indicators & power-code gems above Time Guardians
    const chargePipGeo = new THREE.OctahedronGeometry(0.18, 0);
    chargePipGeo.scale(0.85, 1.45, 0.85);
    const chargePipMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
    this.temporalChargePipPool = this.createSimplePool(chargePipGeo, chargePipMat, 64);
    this.temporalChargePipPool.renderOrder = 15;
    this.temporalChargePipPool.setColorAt(0, new THREE.Color(0xfbbf24));

    // Tétraèdre Laser suspended electric core sphere
    const electricOrbGeo = new THREE.IcosahedronGeometry(0.28, 1);
    const electricOrbMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
    this.eliteElectricOrbPool = this.createSimplePool(electricOrbGeo, electricOrbMat, 32);
    this.eliteElectricOrbPool.renderOrder = 14;
    this.eliteElectricOrbPool.setColorAt(0, new THREE.Color(0xef4444));
    this.disposableMats.push(
      this.forcefieldDomeMat,
      this.auroraPulseMat,
      this.teslaZoneMat,
      this.chronoDialMat,
      temporalEchoMat,
      chargePipMat,
      electricOrbMat
    );

    const slamGeo = new THREE.RingGeometry(0.86, 1.0, 40);
    slamGeo.rotateX(-Math.PI / 2);
    this.mortarTelegraphPool = this.createSimplePool(slamGeo, this.mortarTelegraphMat, 24);

    const ringGeo = new THREE.RingGeometry(0.18, 1.0, 64);
    ringGeo.rotateX(-Math.PI / 2);
    this.ringPool = this.createSimplePool(ringGeo, this.ringShaderMat, MAX_RINGS);
    this.ringPool.setColorAt(0, new THREE.Color(0xffffff));

    const sphereWaveGeo = new THREE.SphereGeometry(1, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.52);
    this.sphereWavePool = this.createSimplePool(sphereWaveGeo, this.sphereWaveShaderMat, MAX_RINGS);
    this.sphereWavePool.renderOrder = 6;
    this.sphereWavePool.setColorAt(0, new THREE.Color(0xffffff));

    this.disposableMats.push(
      darkGraphiteMat,
      vortexBlackHoleMat,
      this.enemyOrbShaderMat,
      this.playerLanceMat,
      this.playerScytheMat,
      this.scytheOutlineMat,
      this.playerDiscMat,
      this.starBoomerangMat,
      this.tesseractMineMat,
      this.playerOrbitMat,
      this.playerFamiliarMat,
      this.playerFamiliarBoltMat,
      this.playerPylonMat,
      this.playerPylonOrbMat,
      this.beamShaderMat,
      this.lanceTrailMat,
      this.cubeTrailMat,
      this.scytheGhostMat,
      this.scytheSlashMat,
      this.whipSlashMat,
      this.whipScarGroundMat,
      this.whipScarLightMat,
      this.pendulumBreachGroundMat,
      this.pendulumBreachSlashMat,
      this.trailCurtainMat,
      this.luminousOrbMat,
      this.vortexRingMat,
      this.ringShaderMat,
      this.sphereWaveShaderMat,
      this.arcShaderMat,
      this.telegraphShaderMat,
      this.flareShaderMat,
      this.shieldRingMat,
      this.slamTelegraphMat,
      this.mortarTelegraphMat,
      this.relicColoredMat,
      deathSpikeMat,
      this.starMeteorFireMat,
      shieldBorderMat
    );

    if (this.lastEnergyColorArgs?.tesseractColorId) {
      const tessHex = getTesseractColorDef(this.lastEnergyColorArgs.tesseractColorId).hex;
      this.scytheOutlineMat.color.setHex(tessHex);
      this.scytheSlashMat.uniforms.uSlashColor.value.setHex(tessHex);
    }
  }

  private initGameplayStage3(): void {
    this.focusVisuals = new FocusVisuals(this.scene);
    this.solarBeamVisuals = new SolarBeamVisuals(this.scene);
    this.kaleideodVisuals = new KaleideodVisuals(this.scene);
    this.barrier3dVisuals = new Barrier3DVisuals(this.scene);

    // Sanctuary / Constellation / Locked Spheres
    const lockedSphereGeo = new THREE.SphereGeometry(0.92, 18, 14);
    const lockedSphereMat = new THREE.MeshToonMaterial({
      color: 0x71717a,
      gradientMap: this.toonGradient,
    });
    this.lockedSpherePool = this.createOutlinedPool(lockedSphereGeo, lockedSphereMat, 32, 0.15, true);

    const weaponPlinthGeo = toFlatGeometry(new THREE.CylinderGeometry(1.05, 1.32, 0.56, 8));
    const weaponPlinthMat = new THREE.MeshToonMaterial({
      color: 0xffffff,
      gradientMap: this.toonGradient,
    });
    this.weaponPlinthPool = this.createOutlinedPool(weaponPlinthGeo, weaponPlinthMat, 28, 0.12, true);
    this.weaponPlinthPool.main.setColorAt(0, new THREE.Color(0x27272a));

    const weaponSpireGeo = toFlatGeometry(new THREE.CylinderGeometry(0.28, 0.68, 1.5, 8));
    const weaponSpireMat = new THREE.MeshToonMaterial({
      color: 0xffffff,
      gradientMap: this.toonGradient,
    });
    this.weaponPylonSpirePool = this.createOutlinedPool(weaponSpireGeo, weaponSpireMat, 28, 0.11, true);
    this.weaponPylonSpirePool.main.setColorAt(0, new THREE.Color(0x3f3f46));

    const weaponHaloGeo = toFlatGeometry(new THREE.TorusGeometry(1.16, 0.08, 4, 8));
    const weaponHaloMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
    });
    this.weaponPylonHaloPool = this.createSimplePool(weaponHaloGeo, weaponHaloMat, 48);
    this.weaponPylonHaloPool.setColorAt(0, new THREE.Color(0x38bdf8));

    const weaponCrystalGeo = toFlatGeometry(new THREE.OctahedronGeometry(0.68, 0));
    const weaponCrystalMat = new THREE.MeshToonMaterial({
      color: 0xffffff,
      gradientMap: this.toonGradient,
    });
    this.weaponCrystalPool = this.createOutlinedPool(weaponCrystalGeo, weaponCrystalMat, 96, 0.14, true);
    this.weaponCrystalPool.main.setColorAt(0, new THREE.Color(0xf4f4f5));

    this.constellationStarMat = createConstellationStarMaterial();
    const starBillboardGeo = new THREE.PlaneGeometry(1, 1);
    this.constellationStarPool = this.createSimplePool(
      starBillboardGeo,
      this.constellationStarMat,
      32
    );
    this.constellationStarPool.renderOrder = 10;
    this.constellationStarPool.setColorAt(0, new THREE.Color(0xffffff));

    // 3D Sanctuaire de Mérites (Plaza Monument at x=0, z=-7.5): stylized architectural forge + permanent ruined state
    this.meritShrineGroup = new THREE.Group();
    this.meritShrineGroup.position.set(0, 0, -7.5);
    this.meritShrineGroup.visible = false;

    const shrineObsidianMat = new THREE.MeshStandardMaterial({
      color: 0x17181f,
      roughness: 0.66,
      metalness: 0.28,
      flatShading: true,
    });
    const shrineTrimMat = new THREE.MeshStandardMaterial({
      color: 0x333745,
      roughness: 0.48,
      metalness: 0.48,
      flatShading: true,
    });
    const shrineChalkMat = new THREE.MeshStandardMaterial({
      color: 0xf1f2f6,
      roughness: 0.52,
      metalness: 0.14,
      flatShading: true,
    });
    const shrineBrassMat = new THREE.MeshStandardMaterial({
      color: 0xd4a338,
      roughness: 0.34,
      metalness: 0.68,
      flatShading: true,
    });
    const shrineRuinStoneMat = new THREE.MeshStandardMaterial({
      color: 0x202127,
      roughness: 0.92,
      metalness: 0.08,
      flatShading: true,
    });
    const shrineRuinChalkMat = new THREE.MeshStandardMaterial({
      color: 0x8e919c,
      roughness: 0.88,
      metalness: 0.06,
      flatShading: true,
    });
    const shrineCraterMat = new THREE.MeshBasicMaterial({
      color: 0x111216,
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
    });
    const shrineCraterRingMat = new THREE.MeshBasicMaterial({
      color: 0x2a2c35,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    const shrineOutlineMat = new THREE.MeshBasicMaterial({
      color: 0x0b0b0d,
      side: THREE.BackSide,
    });

    this.shrineCoreMat = new THREE.MeshStandardMaterial({
      color: 0x2dd4bf,
      emissive: 0x0d9488,
      emissiveIntensity: 0.82,
      roughness: 0.24,
      metalness: 0.38,
      flatShading: true,
    });
    this.shrineEnergyMat = new THREE.MeshStandardMaterial({
      color: 0x5eead4,
      emissive: 0x14b8a6,
      emissiveIntensity: 0.72,
      roughness: 0.28,
      metalness: 0.3,
      flatShading: true,
    });

    const addOutlinedChild = (
      parent: THREE.Object3D,
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      pos: [number, number, number],
      rot: [number, number, number] = [0, 0, 0],
      scl: [number, number, number] = [1, 1, 1],
      outlineScale = 1.055
    ): THREE.Mesh => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(pos[0], pos[1], pos[2]);
      m.rotation.set(rot[0], rot[1], rot[2]);
      m.scale.set(scl[0], scl[1], scl[2]);
      m.castShadow = true;
      m.receiveShadow = true;
      if (outlineScale > 1.001) {
        const out = new THREE.Mesh(geo, shrineOutlineMat);
        out.scale.setScalar(outlineScale);
        m.add(out);
      }
      parent.add(m);
      return m;
    };

    // === INTACT ARCHITECTURAL MONUMENT ===
    this.shrineIntactGroup = new THREE.Group();

    // 1. Three-tier stepped octagonal dais with stark architectural chalk collar & recessed energy anvil
    addOutlinedChild(
      this.shrineIntactGroup,
      new THREE.CylinderGeometry(2.68, 3.04, 0.28, 8),
      shrineObsidianMat,
      [0, 0.14, 0],
      [0, Math.PI / 8, 0],
      [1, 1, 1],
      1.032
    );
    addOutlinedChild(
      this.shrineIntactGroup,
      new THREE.CylinderGeometry(2.26, 2.46, 0.16, 8),
      shrineChalkMat,
      [0, 0.35, 0],
      [0, Math.PI / 8, 0],
      [1, 1, 1],
      1.035
    );
    addOutlinedChild(
      this.shrineIntactGroup,
      new THREE.CylinderGeometry(1.62, 1.94, 0.3, 8),
      shrineTrimMat,
      [0, 0.56, 0],
      [0, Math.PI / 8, 0],
      [1, 1, 1],
      1.04
    );
    // Central recessed glowing forge well + brass emitter collar
    addOutlinedChild(
      this.shrineIntactGroup,
      new THREE.CylinderGeometry(0.92, 1.06, 0.14, 8),
      shrineObsidianMat,
      [0, 0.76, 0],
      [0, Math.PI / 8, 0],
      [1, 1, 1],
      1.05
    );
    addOutlinedChild(
      this.shrineIntactGroup,
      new THREE.TorusGeometry(0.86, 0.055, 6, 8),
      shrineBrassMat,
      [0, 0.84, 0],
      [Math.PI / 2, 0, Math.PI / 8],
      [1, 1, 1],
      1.08
    );
    const wellPad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.76, 0.05, 8),
      this.shrineEnergyMat
    );
    wellPad.position.set(0, 0.835, 0);
    wellPad.rotation.y = Math.PI / 8;
    this.shrineIntactGroup.add(wellPad);

    // 2. Four cardinal stabilizer ramps / monolith access steps
    const rampGeo = new THREE.BoxGeometry(0.92, 0.24, 1.08);
    const rampTrimGeo = new THREE.BoxGeometry(0.56, 0.06, 0.96);
    for (let ci = 0; ci < 4; ci++) {
      const ang = (ci * Math.PI) / 2;
      const rx = Math.cos(ang) * 2.55;
      const rz = Math.sin(ang) * 2.55;
      addOutlinedChild(
        this.shrineIntactGroup,
        rampGeo,
        shrineObsidianMat,
        [rx, 0.14, rz],
        [0, -ang + Math.PI / 2, 0],
        [1, 1, 1],
        1.05
      );
      addOutlinedChild(
        this.shrineIntactGroup,
        rampTrimGeo,
        shrineChalkMat,
        [Math.cos(ang) * 2.48, 0.28, Math.sin(ang) * 2.48],
        [0, -ang + Math.PI / 2, 0],
        [1, 1, 1],
        1.04
      );
    }

    // 3. Four articulated diagonal flying-buttress emitter arms (composite groups)
    this.shrineIntactPillars = [];
    const footGeo = new THREE.BoxGeometry(0.64, 0.62, 0.78);
    const ribGeo = new THREE.BoxGeometry(0.42, 2.55, 0.52);
    const spineGeo = new THREE.BoxGeometry(0.18, 2.28, 0.2);
    const capArmGeo = new THREE.BoxGeometry(0.36, 0.42, 1.02);
    const lensGeo = toFlatGeometry(new THREE.OctahedronGeometry(0.16, 0));

    for (let pi = 0; pi < 4; pi++) {
      const ang = (pi * Math.PI) / 2 + Math.PI / 4;
      const px = Math.cos(ang) * 2.02;
      const pz = Math.sin(ang) * 2.02;

      const armGroup = new THREE.Group();
      armGroup.position.set(px, 0.42, pz);
      // Local +Z points toward the shrine center (0, 0)
      armGroup.rotation.set(0, Math.atan2(-px, -pz), 0);

      // Heavy chamfered plinth footing
      addOutlinedChild(armGroup, footGeo, shrineObsidianMat, [0, 0.28, -0.04], [0, 0, 0], [1, 1, 1], 1.055);
      // Rising angled structural rib leaning slightly inward
      addOutlinedChild(armGroup, ribGeo, shrineObsidianMat, [0, 1.56, 0.14], [0.15, 0, 0], [1, 1, 1], 1.05);
      // Stark chalk-white architectural spine plate on outer ridge
      addOutlinedChild(armGroup, spineGeo, shrineChalkMat, [0, 1.58, -0.14], [0.15, 0, 0], [1, 1, 1], 1.05);
      // Upper inward-cantilevered brass/titanium emitter beak
      addOutlinedChild(armGroup, capArmGeo, shrineTrimMat, [0, 2.74, 0.52], [-0.28, 0, 0], [1, 1, 1], 1.06);
      // Brass clamp collar near emitter tip
      addOutlinedChild(armGroup, new THREE.BoxGeometry(0.44, 0.14, 0.34), shrineBrassMat, [0, 2.72, 0.56], [-0.28, 0, 0], [1, 1, 1], 1.06);
      // Luminous focal emitter prism facing the floating core
      addOutlinedChild(armGroup, lensGeo, this.shrineEnergyMat, [0, 2.6, 0.98], [0, Math.PI / 4, 0], [1, 1.2, 1], 1.09);

      armGroup.userData.baseX = px;
      armGroup.userData.baseZ = pz;
      armGroup.userData.ang = ang;
      armGroup.userData.yaw = Math.atan2(-px, -pz);
      this.shrineIntactGroup.add(armGroup);
      this.shrineIntactPillars.push(armGroup);
    }

    // 4. Four cardinal energy conduit obelisks with levitating crystal tips
    this.shrineConduitCrystals = [];
    const obeliskGeo = new THREE.CylinderGeometry(0.11, 0.24, 1.25, 4);
    const conduitCrystalGeo = toFlatGeometry(new THREE.OctahedronGeometry(0.18, 0));
    for (let ci = 0; ci < 4; ci++) {
      const ang = (ci * Math.PI) / 2;
      const ox = Math.cos(ang) * 1.98;
      const oz = Math.sin(ang) * 1.98;
      addOutlinedChild(
        this.shrineIntactGroup,
        obeliskGeo,
        shrineTrimMat,
        [ox, 0.96, oz],
        [0, ang + Math.PI / 4, 0],
        [1, 1, 1],
        1.07
      );
      const crystal = addOutlinedChild(
        this.shrineIntactGroup,
        conduitCrystalGeo,
        this.shrineEnergyMat,
        [ox, 1.82, oz],
        [0, ang, 0],
        [0.85, 1.38, 0.85],
        1.09
      );
      crystal.userData.baseY = 1.82;
      crystal.userData.phase = ci * (Math.PI / 2);
      this.shrineConduitCrystals.push(crystal);
    }

    // 5. Three-axis precision gyroscopic accelerator rings
    this.shrineOuterRing = new THREE.Group();
    this.shrineOuterRing.position.set(0, 2.48, 0);
    addOutlinedChild(
      this.shrineOuterRing,
      new THREE.TorusGeometry(1.62, 0.064, 6, 8),
      shrineTrimMat,
      [0, 0, 0],
      [0, 0, 0],
      [1, 1, 1],
      1.09
    );
    const vernierGeo = new THREE.BoxGeometry(0.19, 0.19, 0.19);
    for (let vi = 0; vi < 4; vi++) {
      const va = (vi * Math.PI) / 2;
      addOutlinedChild(
        this.shrineOuterRing,
        vernierGeo,
        vi % 2 === 0 ? shrineBrassMat : shrineChalkMat,
        [Math.cos(va) * 1.62, Math.sin(va) * 1.62, 0],
        [0, 0, va + Math.PI / 4],
        [1, 1, 1],
        1.08
      );
    }
    this.shrineIntactGroup.add(this.shrineOuterRing);

    this.shrineMidRing = new THREE.Group();
    this.shrineMidRing.position.set(0, 2.48, 0);
    addOutlinedChild(
      this.shrineMidRing,
      new THREE.TorusGeometry(1.24, 0.052, 6, 8),
      shrineChalkMat,
      [0, 0, 0],
      [0, 0, 0],
      [1, 1, 1],
      1.1
    );
    const clampGeo = new THREE.BoxGeometry(0.16, 0.24, 0.16);
    for (let vi = 0; vi < 2; vi++) {
      const va = vi * Math.PI;
      addOutlinedChild(
        this.shrineMidRing,
        clampGeo,
        shrineBrassMat,
        [Math.cos(va) * 1.24, Math.sin(va) * 1.24, 0],
        [0, 0, va],
        [1, 1, 1],
        1.09
      );
    }
    this.shrineIntactGroup.add(this.shrineMidRing);

    this.shrineInnerRing = addOutlinedChild(
      this.shrineIntactGroup,
      new THREE.TorusGeometry(0.92, 0.04, 6, 8),
      this.shrineEnergyMat,
      [0, 2.48, 0],
      [Math.PI * 0.5, 0, 0],
      [1, 1, 1],
      1.12
    );

    // 6. Suspended architectural upper halo crown
    this.shrineCrownGroup = new THREE.Group();
    this.shrineCrownGroup.position.set(0, 4.18, 0);
    addOutlinedChild(
      this.shrineCrownGroup,
      new THREE.TorusGeometry(0.98, 0.072, 6, 8),
      shrineObsidianMat,
      [0, 0, 0],
      [Math.PI / 2, 0, Math.PI / 8],
      [1, 1, 1],
      1.08
    );
    addOutlinedChild(
      this.shrineCrownGroup,
      new THREE.TorusGeometry(0.74, 0.038, 6, 8),
      shrineChalkMat,
      [0, 0.12, 0],
      [Math.PI / 2, 0, Math.PI / 8],
      [1, 1, 1],
      1.09
    );
    addOutlinedChild(
      this.shrineCrownGroup,
      new THREE.ConeGeometry(0.24, 0.56, 4),
      shrineBrassMat,
      [0, -0.22, 0],
      [Math.PI, Math.PI / 4, 0],
      [1, 1, 1],
      1.08
    );
    const prongGeo = new THREE.BoxGeometry(0.14, 0.34, 0.24);
    for (let ki = 0; ki < 4; ki++) {
      const ka = (ki * Math.PI) / 2 + Math.PI / 4;
      addOutlinedChild(
        this.shrineCrownGroup,
        prongGeo,
        shrineTrimMat,
        [Math.cos(ka) * 0.98, 0.12, Math.sin(ka) * 0.98],
        [0, -ka, 0],
        [1, 1, 1],
        1.08
      );
    }
    this.shrineIntactGroup.add(this.shrineCrownGroup);

    // 7. Layered Prismatic Forge Core + 4 Orbiting Tetrahedral Minting Shards
    this.shrineCoreMesh = addOutlinedChild(
      this.shrineIntactGroup,
      toFlatGeometry(new THREE.OctahedronGeometry(0.62, 0)),
      this.shrineCoreMat,
      [0, 2.48, 0],
      [0, 0, 0],
      [1, 1.32, 1],
      1.075
    );
    this.shrineCoreInnerMesh = addOutlinedChild(
      this.shrineIntactGroup,
      toFlatGeometry(new THREE.BoxGeometry(0.56, 0.56, 0.56)),
      shrineObsidianMat,
      [0, 2.48, 0],
      [Math.PI / 4, Math.PI / 4, 0],
      [1, 1, 1],
      1.06
    );
    this.shrineOrbitShards = [];
    const shardGeo = toFlatGeometry(new THREE.TetrahedronGeometry(0.18, 0));
    for (let si = 0; si < 4; si++) {
      const shard = addOutlinedChild(
        this.shrineIntactGroup,
        shardGeo,
        si % 2 === 0 ? shrineChalkMat : this.shrineEnergyMat,
        [0, 2.48, 0],
        [0, 0, 0],
        [1, 1, 1],
        1.1
      );
      this.shrineOrbitShards.push(shard);
    }

    this.meritShrineGroup.add(this.shrineIntactGroup);

    // === PERMANENT REALISTIC DESTROYED / RUINED STATE ===
    // Strictly monochrome shattered obsidian & weathered architectural stone — zero glow, zero animation.
    this.shrineRuinedGroup = new THREE.Group();
    this.shrineRuinedGroup.visible = false;

    const craterDisk = new THREE.Mesh(new THREE.CircleGeometry(3.2, 8), shrineCraterMat);
    craterDisk.rotation.x = -Math.PI / 2;
    craterDisk.position.y = 0.018;
    this.shrineRuinedGroup.add(craterDisk);

    const craterRing = new THREE.Mesh(new THREE.RingGeometry(2.1, 3.05, 8), shrineCraterRingMat);
    craterRing.rotation.x = -Math.PI / 2;
    craterRing.position.y = 0.022;
    this.shrineRuinedGroup.add(craterRing);

    // Split/cracked base dais halves + shattered pale collar segments
    addOutlinedChild(
      this.shrineRuinedGroup,
      new THREE.CylinderGeometry(2.55, 2.88, 0.28, 8, 1, false, 0, Math.PI * 1.12),
      shrineRuinStoneMat,
      [-0.16, 0.14, 0.1],
      [0.06, 0.25, 0.07],
      [1, 1, 1],
      1.035
    );
    addOutlinedChild(
      this.shrineRuinedGroup,
      new THREE.CylinderGeometry(2.45, 2.76, 0.25, 8, 1, false, Math.PI * 1.14, Math.PI * 0.84),
      shrineRuinStoneMat,
      [0.2, 0.12, -0.12],
      [-0.07, 0.25, -0.05],
      [1, 1, 1],
      1.035
    );
    addOutlinedChild(
      this.shrineRuinedGroup,
      new THREE.CylinderGeometry(2.05, 2.25, 0.15, 8, 1, false, 0.3, Math.PI * 0.62),
      shrineRuinChalkMat,
      [-0.22, 0.31, 0.14],
      [0.09, 0.3, 0.05],
      [1, 1, 1],
      1.04
    );
    addOutlinedChild(
      this.shrineRuinedGroup,
      new THREE.CylinderGeometry(1.45, 1.72, 0.26, 8, 1, false, 1.4, Math.PI * 1.22),
      shrineRuinStoneMat,
      [0.1, 0.36, -0.08],
      [-0.08, 0.18, 0.09],
      [1, 1, 1],
      1.045
    );

    // 4 uneven jagged buttress stumps with broken white spine fragments
    const stumpSpecs: Array<{ ang: number; h: number; tilt: number }> = [
      { ang: Math.PI * 0.25, h: 1.08, tilt: -0.28 },
      { ang: Math.PI * 0.75, h: 0.56, tilt: -0.36 },
      { ang: Math.PI * 1.25, h: 0.86, tilt: -0.24 },
      { ang: Math.PI * 1.75, h: 0.44, tilt: -0.42 },
    ];
    for (const sp of stumpSpecs) {
      const sx = Math.cos(sp.ang) * 1.96;
      const sz = Math.sin(sp.ang) * 1.96;
      addOutlinedChild(
        this.shrineRuinedGroup,
        new THREE.BoxGeometry(0.48, sp.h, 0.54),
        shrineRuinStoneMat,
        [sx, sp.h * 0.46, sz],
        [Math.sin(sp.ang) * sp.tilt, -sp.ang + 0.14, -Math.cos(sp.ang) * sp.tilt],
        [1, 1, 1],
        1.055
      );
      addOutlinedChild(
        this.shrineRuinedGroup,
        new THREE.BoxGeometry(0.18, sp.h * 0.78, 0.18),
        shrineRuinChalkMat,
        [Math.cos(sp.ang) * 2.18, sp.h * 0.42, Math.sin(sp.ang) * 2.18],
        [Math.sin(sp.ang) * sp.tilt, -sp.ang + 0.14, -Math.cos(sp.ang) * sp.tilt],
        [1, 1, 1],
        1.06
      );
    }

    // Toppled buttress beams & fallen fractured crown halo resting around the crater
    addOutlinedChild(
      this.shrineRuinedGroup,
      new THREE.BoxGeometry(0.44, 1.85, 0.5),
      shrineRuinStoneMat,
      [2.38, 0.23, 1.18],
      [Math.PI * 0.48, 0.42, Math.PI * 0.35]
    );
    addOutlinedChild(
      this.shrineRuinedGroup,
      new THREE.BoxGeometry(0.42, 1.48, 0.46),
      shrineRuinStoneMat,
      [-2.25, 0.24, -1.35],
      [Math.PI * 0.46, -0.78, Math.PI * 0.42]
    );
    addOutlinedChild(
      this.shrineRuinedGroup,
      new THREE.BoxGeometry(0.38, 1.24, 0.42),
      shrineRuinStoneMat,
      [-0.78, 0.24, 2.38],
      [Math.PI * 0.44, 1.15, 0.22]
    );
    // Snapped titanium & chalk gimbal ring arcs half-buried in central rubble
    addOutlinedChild(
      this.shrineRuinedGroup,
      new THREE.TorusGeometry(1.52, 0.064, 6, 8, Math.PI * 1.16),
      shrineRuinStoneMat,
      [0.36, 0.38, 0.18],
      [Math.PI * 0.38, 0.65, 0.45],
      [1, 1, 1],
      1.09
    );
    addOutlinedChild(
      this.shrineRuinedGroup,
      new THREE.TorusGeometry(1.18, 0.05, 6, 8, Math.PI * 0.88),
      shrineRuinChalkMat,
      [-0.58, 0.26, -0.42],
      [Math.PI * 0.44, -0.82, 0.28],
      [1, 1, 1],
      1.1
    );
    // Fallen cracked halo ring on the plaza floor
    addOutlinedChild(
      this.shrineRuinedGroup,
      new THREE.TorusGeometry(0.95, 0.068, 6, 8, Math.PI * 1.42),
      shrineRuinStoneMat,
      [1.45, 0.16, -2.05],
      [Math.PI * 0.48, 0.22, -0.35],
      [1, 1, 1],
      1.09
    );
    // Dead extinguished dark core shard resting in center crater
    addOutlinedChild(
      this.shrineRuinedGroup,
      toFlatGeometry(new THREE.OctahedronGeometry(0.46, 0)),
      shrineRuinStoneMat,
      [-0.12, 0.42, 0.08],
      [0.85, 0.42, 0.62],
      [1.05, 0.72, 0.92],
      1.08
    );

    // Scattered angular obsidian & chalk rubble chunks
    const rubbleGeo = toFlatGeometry(new THREE.DodecahedronGeometry(0.26, 0));
    const rubbleCoords: Array<[number, number, number, number, boolean]> = [
      [-1.18, 0.14, 0.64, 1.15, false],
      [0.92, 0.12, -0.78, 0.88, true],
      [1.48, 0.16, -1.55, 1.28, false],
      [-1.68, 0.13, 1.48, 0.92, true],
      [0.24, 0.18, -0.32, 1.32, false],
      [-0.52, 0.11, -1.85, 0.82, false],
      [1.96, 0.12, 0.24, 0.94, true],
      [-2.15, 0.14, 0.35, 1.05, false],
      [0.72, 0.13, 1.88, 0.86, true],
      [-1.32, 0.15, -1.15, 0.96, false],
    ];
    for (let ri = 0; ri < rubbleCoords.length; ri++) {
      const [rx, ry, rz, rs, isChalk] = rubbleCoords[ri];
      addOutlinedChild(
        this.shrineRuinedGroup,
        rubbleGeo,
        isChalk ? shrineRuinChalkMat : shrineRuinStoneMat,
        [rx, ry, rz],
        [ri * 0.9, ri * 1.4, ri * 0.6],
        [rs, rs * 0.72, rs * 0.95]
      );
    }
    this.meritShrineGroup.add(this.shrineRuinedGroup);
    this.scene.add(this.meritShrineGroup);

    // Cinematic Merit Shrine Explosion VFX Group (auto-hides with meritShrineGroup)
    this.shrineShatterFxGroup = new THREE.Group();
    this.shrineShatterFxGroup.visible = false;

    const beamGeo = new THREE.CylinderGeometry(0.65, 1.35, 38, 16, 1, true);
    this.shrineShatterBeamMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.shrineShatterBeam = new THREE.Mesh(beamGeo, this.shrineShatterBeamMat);
    this.shrineShatterBeam.position.set(0, 19, 0);
    this.shrineShatterFxGroup.add(this.shrineShatterBeam);

    const novaGeo = new THREE.IcosahedronGeometry(1.0, 2);
    this.shrineShatterNovaMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.shrineShatterNova = new THREE.Mesh(novaGeo, this.shrineShatterNovaMat);
    this.shrineShatterNova.position.set(0, 2.45, 0);
    this.shrineShatterFxGroup.add(this.shrineShatterNova);

    const ringAGeo = new THREE.RingGeometry(0.72, 1.0, 48);
    ringAGeo.rotateX(-Math.PI / 2);
    this.shrineShatterRingAMat = new THREE.MeshBasicMaterial({
      color: 0x5eead4,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.shrineShatterRingA = new THREE.Mesh(ringAGeo, this.shrineShatterRingAMat);
    this.shrineShatterRingA.position.set(0, 0.14, 0);
    this.shrineShatterFxGroup.add(this.shrineShatterRingA);

    const ringBGeo = new THREE.RingGeometry(0.84, 1.0, 48);
    ringBGeo.rotateX(-Math.PI / 2);
    this.shrineShatterRingBMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.shrineShatterRingB = new THREE.Mesh(ringBGeo, this.shrineShatterRingBMat);
    this.shrineShatterRingB.position.set(0, 0.18, 0);
    this.shrineShatterFxGroup.add(this.shrineShatterRingB);

    const torusGeo = new THREE.TorusGeometry(1.0, 0.085, 8, 48);
    this.shrineShatterTorusMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.shrineShatterTorus = new THREE.Mesh(torusGeo, this.shrineShatterTorusMat);
    this.shrineShatterTorus.position.set(0, 2.35, 0);
    this.shrineShatterTorus.rotation.set(Math.PI * 0.34, 0.25, 0.18);
    this.shrineShatterFxGroup.add(this.shrineShatterTorus);

    this.shrineShatterLight = new THREE.PointLight(0x7dd3fc, 0, 38, 1.35);
    this.shrineShatterLight.position.set(0, 3.6, 0);
    this.shrineShatterFxGroup.add(this.shrineShatterLight);

    this.meritShrineGroup.add(this.shrineShatterFxGroup);
    this.disposableGeos.push(beamGeo, novaGeo, ringAGeo, ringBGeo, torusGeo);
    this.disposableMats.push(
      this.shrineShatterBeamMat,
      this.shrineShatterNovaMat,
      this.shrineShatterRingAMat,
      this.shrineShatterRingBMat,
      this.shrineShatterTorusMat
    );

    // Transient shattering debris pool (48 angular stone shards during final destruction)
    this.shrineShatterDebrisPool = this.createOutlinedPool(
      rubbleGeo,
      shrineRuinStoneMat,
      48,
      0.08,
      true
    );

    // Glowing crystalline energy shards & rising embers pool (44 instances)
    const energyShardGeo = toFlatGeometry(new THREE.OctahedronGeometry(0.24, 0));
    const energyShardMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.shrineShatterEnergyPool = new THREE.InstancedMesh(energyShardGeo, energyShardMat, 44);
    this.shrineShatterEnergyPool.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shrineShatterEnergyPool.frustumCulled = false;
    this.shrineShatterEnergyPool.count = 0;
    this.scene.add(this.shrineShatterEnergyPool);
    this.disposableGeos.push(energyShardGeo);
    this.disposableMats.push(energyShardMat);

    // Camera-facing rolling Merit billboards on the Sanctuary floor (matching MeritOrbVisual double-struck "M" disc)
    const meritCanvas = document.createElement('canvas');
    meritCanvas.width = 256;
    meritCanvas.height = 256;
    const mCtx = meritCanvas.getContext('2d');
    if (mCtx) {
      mCtx.clearRect(0, 0, 256, 256);
      mCtx.fillStyle = '#000000';
      mCtx.fillRect(0, 0, 256, 256);
      mCtx.globalCompositeOperation = 'lighter';

      // Red channel: radial glowing Merit disc alpha (matches MeritOrbVisual)
      const discGrad = mCtx.createRadialGradient(128, 128, 0, 128, 128, 126);
      discGrad.addColorStop(0.0, 'rgba(255, 0, 0, 0.98)');
      discGrad.addColorStop(0.42, 'rgba(255, 0, 0, 0.80)');
      discGrad.addColorStop(0.72, 'rgba(255, 0, 0, 0.36)');
      discGrad.addColorStop(1.0, 'rgba(255, 0, 0, 0.0)');
      mCtx.fillStyle = discGrad;
      mCtx.fillRect(0, 0, 256, 256);

      // Green channel: luminous inner core highlight
      const coreGrad = mCtx.createRadialGradient(128, 128, 0, 128, 128, 86);
      coreGrad.addColorStop(0.0, 'rgba(0, 255, 0, 1.0)');
      coreGrad.addColorStop(0.45, 'rgba(0, 255, 0, 0.52)');
      coreGrad.addColorStop(1.0, 'rgba(0, 255, 0, 0.0)');
      mCtx.fillStyle = coreGrad;
      mCtx.fillRect(0, 0, 256, 256);

      // Blue channel: crisp double-struck "M" emblem (exact 24x24 viewBox geometry from MeritOrbVisual)
      const gScale = 6.2;
      const gOff = 128 - 12 * gScale;
      mCtx.strokeStyle = 'rgb(0, 0, 255)';
      mCtx.lineCap = 'square';
      mCtx.lineJoin = 'miter';
      mCtx.lineWidth = 1.65 * gScale;
      mCtx.beginPath();
      mCtx.moveTo(gOff + 4.5 * gScale, gOff + 19 * gScale);
      mCtx.lineTo(gOff + 4.5 * gScale, gOff + 5 * gScale);
      mCtx.lineTo(gOff + 6.8 * gScale, gOff + 5 * gScale);
      mCtx.lineTo(gOff + 12 * gScale, gOff + 14.5 * gScale);
      mCtx.lineTo(gOff + 17.2 * gScale, gOff + 5 * gScale);
      mCtx.lineTo(gOff + 19.5 * gScale, gOff + 5 * gScale);
      mCtx.lineTo(gOff + 19.5 * gScale, gOff + 19 * gScale);
      mCtx.stroke();

      mCtx.lineWidth = 1.3 * gScale;
      mCtx.beginPath();
      mCtx.moveTo(gOff + 6.6 * gScale, gOff + 19 * gScale);
      mCtx.lineTo(gOff + 6.6 * gScale, gOff + 7.8 * gScale);
      mCtx.moveTo(gOff + 17.4 * gScale, gOff + 19 * gScale);
      mCtx.lineTo(gOff + 17.4 * gScale, gOff + 7.8 * gScale);
      mCtx.moveTo(gOff + 3.2 * gScale, gOff + 5 * gScale);
      mCtx.lineTo(gOff + 7.4 * gScale, gOff + 5 * gScale);
      mCtx.moveTo(gOff + 16.6 * gScale, gOff + 5 * gScale);
      mCtx.lineTo(gOff + 20.8 * gScale, gOff + 5 * gScale);
      mCtx.moveTo(gOff + 3.2 * gScale, gOff + 19 * gScale);
      mCtx.lineTo(gOff + 7.6 * gScale, gOff + 19 * gScale);
      mCtx.moveTo(gOff + 16.4 * gScale, gOff + 19 * gScale);
      mCtx.lineTo(gOff + 20.8 * gScale, gOff + 19 * gScale);
      mCtx.stroke();
    }
    this.sanctuaryMeritTex = new THREE.CanvasTexture(meritCanvas);
    this.sanctuaryMeritTex.minFilter = THREE.LinearMipmapLinearFilter;
    this.sanctuaryMeritTex.magFilter = THREE.LinearFilter;
    this.sanctuaryMeritTex.needsUpdate = true;

    const dropBillboardGeo = new THREE.PlaneGeometry(1.18, 1.18);
    this.disposableGeos.push(dropBillboardGeo);
    const dropBillboardMat = new THREE.ShaderMaterial({
      uniforms: {
        uMeritMap: { value: this.sanctuaryMeritTex },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vColor;
        void main() {
          vUv = uv;
          #ifdef USE_INSTANCING_COLOR
            vColor = instanceColor;
          #else
            vColor = vec3(0.18, 0.83, 0.75);
          #endif
          #ifdef USE_INSTANCING
            vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
          #else
            vec4 worldPos = modelMatrix * vec4(position, 1.0);
          #endif
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMeritMap;
        varying vec2 vUv;
        varying vec3 vColor;
        void main() {
          vec3 m = texture2D(uMeritMap, vUv).rgb;
          float disc = m.r;
          float core = m.g;
          float glyph = smoothstep(0.16, 0.68, m.b);
          vec3 midTone = vColor * 0.78;
          vec3 brightCore = mix(vColor, vec3(1.0), 0.30);
          vec3 orbCol = mix(midTone, brightCore, core);
          vec3 inkCol = vColor * 0.22 + vec3(0.015, 0.018, 0.025);
          vec3 finalCol = mix(orbCol, inkCol, glyph);
          float alpha = clamp(max(disc * 0.96, glyph * 0.98), 0.0, 1.0);
          if (alpha < 0.015) discard;
          gl_FragColor = vec4(finalCol, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.disposableMats.push(dropBillboardMat);
    this.sanctuaryDropPool = new THREE.InstancedMesh(dropBillboardGeo, dropBillboardMat, 64);
    this.sanctuaryDropPool.count = 0;
    this.sanctuaryDropPool.frustumCulled = false;
    this.sanctuaryDropPool.renderOrder = 6;
    this.sanctuaryDropPool.setColorAt(0, new THREE.Color(0x2dd4bf));
    this.scene.add(this.sanctuaryDropPool);

    // Co-op Multi-Tesseract Allies + Tether Particles
    this.coopAllyEdgeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.45,
      metalness: 0.25,
      transparent: true,
      opacity: 0.92,
    });
    this.coopAllyInnerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
    });
    this.coopAllyShieldMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.coopAllyEdgeInst = new THREE.InstancedMesh(
      this.sharedStrutGeo,
      this.coopAllyEdgeMat,
      MAX_COOP_ALLIES * 32
    );
    this.coopAllyEdgeInst.count = 0;
    this.coopAllyEdgeInst.frustumCulled = false;
    this.coopAllyEdgeInst.renderOrder = 3;
    this.coopAllyEdgeInst.setColorAt(0, new THREE.Color(0xffffff));

    this.coopAllyInnerInst = new THREE.InstancedMesh(
      this.sharedStrutGeo,
      this.coopAllyInnerMat,
      MAX_COOP_ALLIES * 32
    );
    this.coopAllyInnerInst.count = 0;
    this.coopAllyInnerInst.frustumCulled = false;
    this.coopAllyInnerInst.renderOrder = 3;
    this.coopAllyInnerInst.setColorAt(0, new THREE.Color(0xffffff));

    this.coopAllyShieldInst = new THREE.InstancedMesh(
      this.sharedStrutGeo,
      this.coopAllyShieldMat,
      MAX_COOP_ALLIES * 32
    );
    this.coopAllyShieldInst.count = 0;
    this.coopAllyShieldInst.frustumCulled = false;
    this.coopAllyShieldInst.renderOrder = 5;
    this.coopAllyShieldInst.setColorAt(0, new THREE.Color(0xffffff));

    // Per-slot complete PBR + Glint Shader + Joints + Additive Enchant Aura meshes (100% parity with local player)
    for (let i = 0; i < MAX_COOP_ALLIES; i++) {
      const uniforms = this.createTesseractEnchantUniforms();
      const mat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        metalness: 0.14,
        roughness: 0.68,
        clearcoat: 0.28,
        clearcoatRoughness: 0.24,
        iridescence: 0,
        iridescenceIOR: 1.3,
        sheen: 0,
        sheenRoughness: 0.5,
        sheenColor: new THREE.Color(0xffffff),
        envMap: this.tesseractEnvMap,
        envMapIntensity: 1.55,
        transparent: false,
        opacity: 1,
      });
      this.attachTesseractEnchantShader(mat, uniforms);
      const auraMat = this.createTesseractEnchantAuraMaterial(uniforms);
      this.disposableMats.push(mat, auraMat);

      const inst = new THREE.InstancedMesh(this.sharedStrutGeo, mat, 32);
      inst.count = 0;
      inst.castShadow = true;
      inst.frustumCulled = false;
      inst.renderOrder = 3;

      const jointInst = new THREE.InstancedMesh(this.sharedJointGeo, mat, 16);
      jointInst.count = 0;
      jointInst.castShadow = true;
      jointInst.frustumCulled = false;
      jointInst.renderOrder = 3;

      const auraInst = new THREE.InstancedMesh(this.sharedStrutGeo, auraMat, 32);
      auraInst.count = 0;
      auraInst.frustumCulled = false;
      auraInst.renderOrder = 4;

      this.coopAllyEnchantUniforms.push(uniforms);
      this.coopAllySkinMats.push(mat);
      this.coopAllySkinMeshes.push(inst);
      this.coopAllyJointMeshes.push(jointInst);
      this.coopAllyEnchantAuraMats.push(auraMat);
      this.coopAllyEnchantAuraMeshes.push(auraInst);
      this.scene.add(inst, jointInst, auraInst);
    }

    const tetherGeo = new THREE.BoxGeometry(0.095, 1.0, 0.095);
    this.coopTetherParticleMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.coopTetherParticleInst = new THREE.InstancedMesh(
      tetherGeo,
      this.coopTetherParticleMat,
      MAX_COOP_TETHER_PARTICLES
    );
    this.coopTetherParticleInst.count = 0;
    this.coopTetherParticleInst.frustumCulled = false;
    this.coopTetherParticleInst.renderOrder = 6;
    this.coopTetherParticleInst.setColorAt(0, new THREE.Color(0xffffff));
    const shieldDomeGeo = new THREE.IcosahedronGeometry(1.78, 1);
    this.coopAllyShieldDomeMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.22,
      wireframe: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    this.coopAllyShieldDomeInst = new THREE.InstancedMesh(
      shieldDomeGeo,
      this.coopAllyShieldDomeMat,
      MAX_COOP_ALLIES
    );
    this.coopAllyShieldDomeInst.count = 0;
    this.coopAllyShieldDomeInst.frustumCulled = false;
    this.coopAllyShieldDomeInst.renderOrder = 8;

    const reviveRingGeo = new THREE.RingGeometry(3.75, 4.2, 40);
    reviveRingGeo.rotateX(-Math.PI / 2);
    this.coopReviveRingMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    this.coopReviveRingInst = new THREE.InstancedMesh(
      reviveRingGeo,
      this.coopReviveRingMat,
      MAX_COOP_ALLIES + 1
    );
    this.coopReviveRingInst.count = 0;
    this.coopReviveRingInst.frustumCulled = false;
    this.coopReviveRingInst.renderOrder = 4;
    this.coopReviveRingInst.setColorAt(0, new THREE.Color(0x22d3ee));
    this.disposableGeos.push(shieldDomeGeo, reviveRingGeo);
    this.disposableMats.push(this.coopAllyShieldDomeMat, this.coopReviveRingMat);

    this.scene.add(
      this.coopAllyEdgeInst,
      this.coopAllyInnerInst,
      this.coopAllyShieldInst,
      this.coopTetherParticleInst,
      this.coopAllyShieldDomeInst,
      this.coopReviveRingInst
    );

    // Translucent 4D Mirror Double
    this.cloneEdgeMat = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x6d28d9,
      emissiveIntensity: 0.42,
      roughness: 0.35,
      metalness: 0.25,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    this.cloneInnerMat = new THREE.MeshBasicMaterial({
      color: 0xf3e8ff,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });

    this.cloneGroup = new THREE.Group();
    this.cloneGroup.visible = false;
    this.cloneEdgeInst = new THREE.InstancedMesh(this.sharedStrutGeo, this.cloneEdgeMat, 32);
    this.cloneEdgeInst.frustumCulled = false;
    this.cloneEdgeInst.renderOrder = 3;
    this.cloneInnerEdgeInst = new THREE.InstancedMesh(this.sharedStrutGeo, this.cloneInnerMat, 32);
    this.cloneInnerEdgeInst.frustumCulled = false;
    this.cloneInnerEdgeInst.renderOrder = 4;
    this.cloneJointInst = new THREE.InstancedMesh(this.sharedJointGeo, this.cloneEdgeMat, 16);
    this.cloneJointInst.frustumCulled = false;
    this.cloneJointInst.renderOrder = 3;
    this.cloneShadowMesh = new THREE.Mesh(this.sharedPlayerShadowGeo, this.sharedHollowShadowMat);
    this.cloneShadowMesh.position.y = 0.02;
    this.cloneGroup.add(
      this.cloneShadowMesh,
      this.cloneEdgeInst,
      this.cloneInnerEdgeInst,
      this.cloneJointInst
    );
    this.scene.add(this.cloneGroup);

    // 4D Weapons Materials & Pools
    this.guillotineFrameMat = createGuillotineFrameMaterial();
    this.resonanceHaloMat = createResonanceHaloMaterial();
    this.playerPendulumMat = new THREE.MeshToonMaterial({ color: 0xf4f4f5, gradientMap: this.toonGradient });
    injectChromaticRefraction(this.playerPendulumMat);
    this.pendulumChainMat = new THREE.MeshStandardMaterial({
      color: 0x22242c,
      roughness: 0.42,
      metalness: 0.62,
      flatShading: true,
    });
    this.resonancePrismMat = new THREE.MeshToonMaterial({ color: 0xeef8ff, gradientMap: this.toonGradient });
    injectChromaticRefraction(this.resonancePrismMat);
    this.guillotineArchMat = new THREE.MeshStandardMaterial({
      color: 0x17181e,
      roughness: 0.44,
      metalness: 0.36,
      flatShading: true,
    });
    this.guillotineBladeMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: this.toonGradient });
    injectChromaticRefraction(this.guillotineBladeMat);
    this.minkowskiOuterMat = createFractalDiffractionMirrorMaterial();
    this.minkowskiInnerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      wireframe: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.minkowskiRingMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const pendBobGeo = createPendulumDiamondGeometry();
    this.pendulumBobPool = this.createOutlinedPool(pendBobGeo, this.playerPendulumMat, MAX_PENDULUMS, 0.08, true);

    const pendChainGeo = toFlatGeometry(new THREE.TorusGeometry(0.48, 0.044, 6, 14));
    pendChainGeo.scale(0.72, 2.05, 0.72);
    this.pendulumChainPool = this.createOutlinedPool(
      pendChainGeo,
      this.pendulumChainMat,
      MAX_PENDULUM_CHAIN_LINKS,
      0.036,
      false
    );

    const resHaloGeo = new THREE.PlaneGeometry(2, 2);
    resHaloGeo.rotateX(-Math.PI / 2);
    this.resonanceHaloPool = this.createSimplePool(resHaloGeo, this.resonanceHaloMat, MAX_RESONANCE);
    this.resonanceHaloPool.renderOrder = 5;
    this.resonanceHaloPool.setColorAt(0, new THREE.Color(0xffffff));

    const resPrismGeo = toFlatGeometry(new THREE.OctahedronGeometry(0.42, 0));
    resPrismGeo.scale(0.68, 1.48, 0.68);
    this.resonancePrismPool = this.createOutlinedPool(resPrismGeo, this.resonancePrismMat, MAX_RESONANCE, 0.08, false);

    const guilFrameGeo = new THREE.PlaneGeometry(2, 2);
    guilFrameGeo.rotateX(-Math.PI / 2);
    this.guillotineFramePool = this.createSimplePool(guilFrameGeo, this.guillotineFrameMat, MAX_GUILLOTINES);
    this.guillotineFramePool.renderOrder = 4;
    this.guillotineFramePool.setColorAt(0, new THREE.Color(0xffffff));

    const guilArchGeo = createGuillotineArchGeometry();
    this.guillotineArchPool = this.createOutlinedPool(
      guilArchGeo,
      this.guillotineArchMat,
      MAX_GUILLOTINES * 2,
      0.065,
      true
    );

    const guilBladeGeo = createGuillotineCleaverGeometry();
    this.guillotineBladePool = this.createOutlinedPool(
      guilBladeGeo,
      this.guillotineBladeMat,
      MAX_GUILLOTINES * 2,
      0.07,
      true
    );

    const minkOuterGeo = toFlatGeometry(new THREE.BoxGeometry(1.48, 1.48, 1.48));
    this.minkowskiOuterPool = this.createSimplePool(minkOuterGeo, this.minkowskiOuterMat, MAX_MINKOWSKI);
    this.minkowskiOuterPool.renderOrder = 6;
    this.minkowskiOuterPool.setColorAt(0, new THREE.Color(0xffffff));

    const minkInnerGeo = new THREE.BoxGeometry(0.86, 0.86, 0.86);
    this.minkowskiInnerPool = this.createSimplePool(minkInnerGeo, this.minkowskiInnerMat, MAX_MINKOWSKI);
    this.minkowskiInnerPool.renderOrder = 7;
    this.minkowskiInnerPool.setColorAt(0, new THREE.Color(0xffffff));

    const minkRingGeo = new THREE.RingGeometry(0.76, 1.0, 24);
    minkRingGeo.rotateX(-Math.PI / 2);
    this.minkowskiRingPool = this.createSimplePool(minkRingGeo, this.minkowskiRingMat, MAX_MINKOWSKI);
    this.minkowskiRingPool.renderOrder = 4;
    this.minkowskiRingPool.setColorAt(0, new THREE.Color(0xffffff));

    const prismCrystalGeo = createPrismCrystalGeometry();
    const prismCrystalMat = new THREE.MeshToonMaterial({
      color: 0xf4f4f8,
      gradientMap: this.toonGradient,
    });
    injectChromaticRefraction(prismCrystalMat);
    this.prismNodePool = this.createOutlinedPool(prismCrystalGeo, prismCrystalMat, 24, 0.085, true);

    const prismHaloGeo = new THREE.RingGeometry(0.84, 1.0, 4);
    prismHaloGeo.rotateZ(Math.PI / 4);
    prismHaloGeo.rotateX(-Math.PI / 2);
    const prismHaloMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.prismHaloPool = this.createSimplePool(prismHaloGeo, prismHaloMat, 24);
    this.prismHaloPool.renderOrder = 6;
    this.prismHaloPool.setColorAt(0, new THREE.Color(0x0e0e10));

    const prismBifrostGeo = new THREE.CylinderGeometry(1.0, 1.0, 1.0, 8, 1, true);
    this.prismBifrostMat = createPrismColumn(false);
    this.prismBifrostPool = this.createSimplePool(prismBifrostGeo, this.prismBifrostMat, 16);
    this.prismBifrostPool.renderOrder = 8;
    this.prismBifrostPool.setColorAt(0, new THREE.Color(0, 0, 0));

    const prismScorchGeo = new THREE.PlaneGeometry(1, 1);
    prismScorchGeo.rotateX(-Math.PI / 2);
    this.prismScorchMat = createPrismScorchMaterial();
    this.prismScorchPool = this.createSimplePool(prismScorchGeo, this.prismScorchMat, 24);
    this.prismScorchPool.renderOrder = 3;
    this.prismScorchPool.setColorAt(0, new THREE.Color(0, 0, 0));

    const prismGuideGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
    this.prismGuideMat = createPrismColumn(true);
    this.prismGuidePool = this.createSimplePool(prismGuideGeo, this.prismGuideMat, 24);
    this.prismGuidePool.renderOrder = 4;
    this.prismGuidePool.setColorAt(0, new THREE.Color(0, 0, 0));

    // KATNYS ultra-rare pink love event: pre-allocated heart pool (zero idle cost when count = 0)
    const katnysHeartShape = new THREE.Shape();
    katnysHeartShape.moveTo(0, -0.35);
    katnysHeartShape.bezierCurveTo(0.45, -0.05, 0.52, 0.35, 0.24, 0.42);
    katnysHeartShape.bezierCurveTo(0.08, 0.46, 0.01, 0.32, 0, 0.24);
    katnysHeartShape.bezierCurveTo(-0.01, 0.32, -0.08, 0.46, -0.24, 0.42);
    katnysHeartShape.bezierCurveTo(-0.52, 0.35, -0.45, -0.05, 0, -0.35);
    const katnysHeartGeo = new THREE.ShapeGeometry(katnysHeartShape, 8);
    const katnysHeartMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.katnysHeartPool = this.createSimplePool(katnysHeartGeo, katnysHeartMat, 260);
    this.katnysHeartPool.renderOrder = 14;
    this.katnysHeartPool.setColorAt(0, new THREE.Color(0xff5fa2));

    // Custom Map Style 3D decoration pools (zero idle draw calls when style === 'default')
    const msBaseGeo = toFlatGeometry(new THREE.ConeGeometry(1.45, 2.5, 6));
    const msMidGeo = toFlatGeometry(new THREE.ConeGeometry(1.1, 2.1, 6));
    const msTopGeo = toFlatGeometry(new THREE.ConeGeometry(0.75, 1.65, 6));
    const msGiftGeo = toFlatGeometry(new THREE.BoxGeometry(0.95, 0.85, 0.95));
    const msRibbonGeo = toFlatGeometry(new THREE.BoxGeometry(1.01, 0.9, 0.16));
    const msStarGeo = toFlatGeometry(new THREE.OctahedronGeometry(0.36, 0));
    const msOrnamentGeo = toFlatGeometry(new THREE.IcosahedronGeometry(0.22, 0));
    const msColumnGeo = toFlatGeometry(new THREE.CylinderGeometry(0.44, 0.5, 2.2, 8));
    const msCrystalGeo = toFlatGeometry(new THREE.CylinderGeometry(0.05, 0.54, 2.6, 6));
    const msRingGeo = new THREE.TorusGeometry(1.15, 0.095, 8, 22);
    const msCanopyGeo = toFlatGeometry(new THREE.DodecahedronGeometry(1.0, 0));
    const msGroundGeo = new THREE.RingGeometry(0.76, 1.0, 24);
    msGroundGeo.rotateX(-Math.PI / 2);
    const msAmbientGeo = toFlatGeometry(new THREE.OctahedronGeometry(0.14, 0));

    const msToonMat = new THREE.MeshToonMaterial({
      color: 0xffffff,
      gradientMap: this.toonGradient,
    });
    const msGlowMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.94,
    });
    const msGroundMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const msAmbientMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    this.disposableGeos.push(
      msBaseGeo,
      msMidGeo,
      msTopGeo,
      msGiftGeo,
      msRibbonGeo,
      msStarGeo,
      msOrnamentGeo,
      msColumnGeo,
      msCrystalGeo,
      msRingGeo,
      msCanopyGeo,
      msGroundGeo,
      msAmbientGeo
    );
    this.disposableMats.push(msToonMat, msGlowMat, msGroundMat, msAmbientMat);

    this.mapStyleBasePool = this.createSimplePool(msBaseGeo, msToonMat, 64);
    this.mapStyleMidPool = this.createSimplePool(msMidGeo, msToonMat, 64);
    this.mapStyleTopPool = this.createSimplePool(msTopGeo, msToonMat, 64);
    this.mapStyleGiftPool = this.createSimplePool(msGiftGeo, msToonMat, 128);
    this.mapStyleRibbonPool = this.createSimplePool(msRibbonGeo, msGlowMat, 220);
    this.mapStyleStarPool = this.createSimplePool(msStarGeo, msGlowMat, 80);
    this.mapStyleOrnamentPool = this.createSimplePool(msOrnamentGeo, msGlowMat, 160);
    this.mapStyleColumnPool = this.createSimplePool(msColumnGeo, msToonMat, 160);
    this.mapStyleCrystalPool = this.createSimplePool(msCrystalGeo, msToonMat, 140);
    this.mapStyleRingPool = this.createSimplePool(msRingGeo, msGlowMat, 110);
    this.mapStyleCanopyPool = this.createSimplePool(msCanopyGeo, msToonMat, 160);
    this.mapStyleGroundPool = this.createSimplePool(msGroundGeo, msGroundMat, 120);
    this.mapStyleGroundPool.renderOrder = 3;
    this.mapStyleAmbientPool = this.createSimplePool(msAmbientGeo, msAmbientMat, 180);
    this.mapStyleAmbientPool.renderOrder = 13;

    const initWhite = new THREE.Color(0xffffff);
    this.mapStyleBasePool.setColorAt(0, initWhite);
    this.mapStyleMidPool.setColorAt(0, initWhite);
    this.mapStyleTopPool.setColorAt(0, initWhite);
    this.mapStyleGiftPool.setColorAt(0, initWhite);
    this.mapStyleRibbonPool.setColorAt(0, initWhite);
    this.mapStyleStarPool.setColorAt(0, initWhite);
    this.mapStyleOrnamentPool.setColorAt(0, initWhite);
    this.mapStyleColumnPool.setColorAt(0, initWhite);
    this.mapStyleCrystalPool.setColorAt(0, initWhite);
    this.mapStyleRingPool.setColorAt(0, initWhite);
    this.mapStyleCanopyPool.setColorAt(0, initWhite);
    this.mapStyleGroundPool.setColorAt(0, initWhite);
    this.mapStyleAmbientPool.setColorAt(0, initWhite);

    const vortexGlassGeo = new THREE.PlaneGeometry(1, 1);
    vortexGlassGeo.rotateX(-Math.PI / 2);
    this.vortexGlassHoleMat = createVortexGlassHoleMaterial();
    this.vortexGlassHolePool = this.createSimplePool(vortexGlassGeo, this.vortexGlassHoleMat, 16);
    this.vortexGlassHolePool.renderOrder = 4;
    this.vortexGlassHolePool.setColorAt(0, new THREE.Color(0, 0, 0));

    const truncOctGeo = createTruncatedOctahedronGeometry();
    this.focusPolyMat = new THREE.MeshToonMaterial({
      color: 0xc084fc,
      gradientMap: this.toonGradient,
    });
    injectChromaticRefraction(this.focusPolyMat);
    this.focusPolyPool = this.createOutlinedPool(
      truncOctGeo,
      this.focusPolyMat,
      36,
      0.065,
      true
    );

    const MAX_SEALED_TRIS = 108;
    for (let s = 0; s < 4; s++) {
      const fillPosArr = new Float32Array(MAX_SEALED_TRIS * 9);
      const fillColArr = new Float32Array(MAX_SEALED_TRIS * 9);
      const edgePosArr = new Float32Array(MAX_SEALED_TRIS * 18);
      const fillGeo = new THREE.BufferGeometry();
      const fillPosAttr = new THREE.BufferAttribute(fillPosArr, 3);
      fillPosAttr.setUsage(THREE.DynamicDrawUsage);
      const fillColAttr = new THREE.BufferAttribute(fillColArr, 3);
      fillColAttr.setUsage(THREE.DynamicDrawUsage);
      fillGeo.setAttribute('position', fillPosAttr);
      fillGeo.setAttribute('color', fillColAttr);
      fillGeo.setDrawRange(0, 0);

      const edgeGeo = new THREE.BufferGeometry();
      const edgePosAttr = new THREE.BufferAttribute(edgePosArr, 3);
      edgePosAttr.setUsage(THREE.DynamicDrawUsage);
      edgeGeo.setAttribute('position', edgePosAttr);
      edgeGeo.setDrawRange(0, 0);

      const fillMat = new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
        fog: true,
      });
      const edgeMat = new THREE.LineBasicMaterial({
        color: 0x0e0e10,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        fog: true,
      });
      this.disposableGeos.push(fillGeo, edgeGeo);
      this.disposableMats.push(fillMat, edgeMat);

      const fillMesh = new THREE.Mesh(fillGeo, fillMat);
      fillMesh.frustumCulled = false;
      fillMesh.renderOrder = 5;
      fillMesh.visible = false;
      const edgeMesh = new THREE.LineSegments(edgeGeo, edgeMat);
      edgeMesh.frustumCulled = false;
      edgeMesh.renderOrder = 6;
      edgeMesh.visible = false;

      this.scene.add(fillMesh);
      this.scene.add(edgeMesh);
      this.sealedPolySlots.push({
        zoneId: -1,
        triCount: 0,
        isInferno: false,
        wallPts: [],
        fillMesh,
        fillMat,
        edgeMesh,
        edgeMat,
        fillPosArr,
        fillColArr,
        edgePosArr,
        tris: Array.from({ length: MAX_SEALED_TRIS }, () => ({
          x0: 0,
          z0: 0,
          x1: 0,
          z1: 0,
          x2: 0,
          z2: 0,
          cx: 0,
          cz: 0,
          rx: 1,
          rz: 0,
          fallMult: 1,
        })),
      });
    }

    // Opening Cinematic 4D wireframe hyper-shapes & 3D shockwave
    this.introHyperEdgeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.introHyperEdgeInst = new THREE.InstancedMesh(this.sharedStrutGeo, this.introHyperEdgeMat, 256);
    this.introHyperEdgeInst.count = 0;
    this.introHyperEdgeInst.frustumCulled = false;
    this.introHyperEdgeInst.renderOrder = 5;
    this.introHyperEdgeInst.setColorAt(0, new THREE.Color(0xffffff));
    this.scene.add(this.introHyperEdgeInst);

    const introShockGeo = new THREE.SphereGeometry(1, 32, 20);
    this.introShockSphereMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.introShockSphereMesh = new THREE.Mesh(introShockGeo, this.introShockSphereMat);
    this.introShockSphereMesh.visible = false;
    this.introShockSphereMesh.renderOrder = 9;
    this.scene.add(this.introShockSphereMesh);

    this.introShockOuterMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0,
      wireframe: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.introShockOuterMesh = new THREE.Mesh(introShockGeo, this.introShockOuterMat);
    this.introShockOuterMesh.visible = false;
    this.introShockOuterMesh.renderOrder = 10;
    this.scene.add(this.introShockOuterMesh);

    this.disposableGeos.push(tetherGeo, introShockGeo);
    this.disposableMats.push(
      lockedSphereMat,
      weaponPlinthMat,
      weaponSpireMat,
      weaponHaloMat,
      weaponCrystalMat,
      this.constellationStarMat,
      this.coopAllyEdgeMat,
      this.coopAllyInnerMat,
      this.coopAllyShieldMat,
      this.coopTetherParticleMat,
      this.cloneEdgeMat,
      this.cloneInnerMat,
      this.guillotineFrameMat,
      this.resonanceHaloMat,
      this.playerPendulumMat,
      this.pendulumChainMat,
      this.resonancePrismMat,
      this.guillotineArchMat,
      this.guillotineBladeMat,
      this.minkowskiOuterMat,
      this.minkowskiInnerMat,
      this.minkowskiRingMat,
      prismCrystalMat,
      prismHaloMat,
      this.prismBifrostMat,
      this.prismScorchMat,
      this.prismGuideMat,
      this.vortexGlassHoleMat,
      this.focusPolyMat,
      this.introHyperEdgeMat,
      this.introShockSphereMat,
      this.introShockOuterMat
    );

    if (this.lastEnergyColorArgs) {
      this.applyEnergyColor(
        this.lastEnergyColorArgs.energyColorId,
        this.lastEnergyColorArgs.tesseractColorId,
        this.lastEnergyColorArgs.enchantColorId,
        this.lastEnergyColorArgs.enchantEnabled
      );
    }
  }

  /**
   * Forces WebGL / ANGLE / mobile GPU drivers to compile and pipeline-link every pooled
   * InstancedMesh & hidden Mesh shader up front during boot, eliminating runtime stutters
   * when lightning (6s), 3D shards/shockwaves (8.5s), slashes (10.5s), or floor (19.5s) appear.
   */
  private prewarmAllMaterials(): void {
    this.ensureGameplayPoolsReady();
    _pos.set(0, -120, 0);
    _quat.identity();
    _scale.setScalar(0.0001);
    _mat4.compose(_pos, _quat, _scale);

    for (const pool of this.allSimplePools) {
      pool.setMatrixAt(0, _mat4);
      pool.instanceMatrix.needsUpdate = true;
      pool.count = 1;
    }
    for (const pool of this.allOutlinedPools) {
      pool.main.setMatrixAt(0, _mat4);
      pool.outline.setMatrixAt(0, _mat4);
      pool.main.instanceMatrix.needsUpdate = true;
      pool.outline.instanceMatrix.needsUpdate = true;
      pool.main.count = 1;
      pool.outline.count = 1;
    }

    const extraInsts: THREE.InstancedMesh[] = [
      this.tesseractEnchantAuraInst,
      this.tesseractXrayInst,
      this.tesseractXrayJointInst,
      this.shieldAegisInst,
      this.shieldAegisJointInst,
      this.cloneEdgeInst,
      this.cloneInnerEdgeInst,
      this.cloneJointInst,
      this.relicEdgeInst,
      this.relicCoreInst,
      this.relicHaloInst,
      this.coopAllyEdgeInst,
      this.coopAllyInnerInst,
      this.coopAllyShieldInst,
      ...this.coopAllySkinMeshes.slice(0, 1),
      ...this.coopAllyJointMeshes.slice(0, 1),
      ...this.coopAllyEnchantAuraMeshes.slice(0, 1),
      this.coopTetherParticleInst,
      this.introHyperEdgeInst,
    ];
    for (const inst of extraInsts) {
      inst.setMatrixAt(0, _mat4);
      inst.instanceMatrix.needsUpdate = true;
      inst.count = 1;
    }

    this.tesseractXrayHaloMesh.visible = true;
    this.introShockSphereMesh.visible = true;
    this.introShockOuterMesh.visible = true;
    this.shieldRingMesh.visible = true;
    this.cloneGroup.visible = true;
    for (let i = 0; i < this.bossRigPool.length; i++) {
      this.bossRigPool[i].group.visible = true;
    }
    this.floorMesh.visible = true;
    this.fogOverlayMesh.visible = true;

    this.renderer.compile(this.scene, this.camera);
    if (this.rtScene && this.postScene && this.postCamera) {
      this.renderer.compile(this.postScene, this.postCamera);
      this.renderer.setRenderTarget(this.rtScene);
      this.renderer.render(this.scene, this.camera);
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.postScene, this.postCamera);
      this.renderer.setClearColor(0x050508, 1);
      this.renderer.clear(true, true, false);
    }

    for (const pool of this.allSimplePools) {
      pool.count = 0;
    }
    for (const pool of this.allOutlinedPools) {
      pool.main.count = 0;
      pool.outline.count = 0;
    }
    for (const inst of extraInsts) {
      inst.count = 0;
    }
    this.tesseractXrayHaloMesh.visible = false;
    this.introShockSphereMesh.visible = false;
    this.introShockOuterMesh.visible = false;
    this.shieldRingMesh.visible = false;
    this.cloneGroup.visible = false;
    for (let i = 0; i < this.bossRigPool.length; i++) {
      this.bossRigPool[i].group.visible = false;
    }
  }

  private clearOverlayIfNeeded(): void {
    if (this.overlayDirty && this.overlayCtx) {
      this.overlayCtx.clearRect(0, 0, this.overlayCanvas.width, this.overlayCanvas.height);
      this.overlayDirty = false;
      this.overlayCanvas.style.display = 'none';
    }
  }

  private createTesseractEnchantUniforms() {
    return {
      uEnchantActive: { value: 0 },
      uEnchantTime: { value: 0 },
      uEnchantColor: { value: new THREE.Color(0xa855f7) },
      uEnchantRainbow: { value: 0 },
      uEnchantIsBiColor: { value: 0 },
      uEnchantSecondaryColor: { value: new THREE.Color(0xffffff) },
      uEnchantPattern: { value: 0 },
    };
  }

  private attachTesseractEnchantShader(
    mat: THREE.MeshPhysicalMaterial,
    uniforms: {
      uEnchantActive: { value: number };
      uEnchantTime: { value: number };
      uEnchantColor: { value: THREE.Color };
      uEnchantRainbow: { value: number };
      uEnchantIsBiColor: { value: number };
      uEnchantSecondaryColor: { value: THREE.Color };
      uEnchantPattern: { value: number };
    }
  ): void {
    mat.customProgramCacheKey = () => 'tesseract_enchant_pbr_v3';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uEnchantActive = uniforms.uEnchantActive;
      shader.uniforms.uEnchantTime = uniforms.uEnchantTime;
      shader.uniforms.uEnchantColor = uniforms.uEnchantColor;
      shader.uniforms.uEnchantRainbow = uniforms.uEnchantRainbow;
      shader.uniforms.uEnchantIsBiColor = uniforms.uEnchantIsBiColor;
      shader.uniforms.uEnchantSecondaryColor = uniforms.uEnchantSecondaryColor;
      shader.uniforms.uEnchantPattern = uniforms.uEnchantPattern;

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `
          #include <common>
          uniform float uEnchantActive;
          uniform float uEnchantTime;
          uniform vec3 uEnchantColor;
          uniform float uEnchantRainbow;
          uniform float uEnchantIsBiColor;
          uniform vec3 uEnchantSecondaryColor;
          uniform float uEnchantPattern;
          `
        )
        .replace(
          '#include <dithering_fragment>',
          `
          #include <dithering_fragment>
          vec3 eViewDir = normalize(vViewPosition);
          float eNdotV = clamp(abs(dot(normalize(vNormal), eViewDir)), 0.0, 1.0);
          float eFresnel = pow(1.0 - eNdotV, 1.75);
          if (uEnchantActive > 0.5) {
            vec2 gCoord = vViewPosition.xy * 1.18 + vec2(vViewPosition.z * 0.42, -vViewPosition.z * 0.31);
            float pat = floor(uEnchantPattern + 0.5);
            float patternVal = 0.0;
            float sparkleVal = 0.0;
            float colorPhase = gCoord.x * 0.35 + gCoord.y * 0.30 - uEnchantTime * 0.35;
            if (pat < 0.5) {
              // 0: Classic diagonal sweeping bands
              float bA = 0.5 + 0.5 * sin(gCoord.x * 5.2 + gCoord.y * 2.8 - uEnchantTime * 3.1);
              float bB = 0.5 + 0.5 * sin(gCoord.x * -3.6 + gCoord.y * 5.8 + uEnchantTime * 2.25);
              patternVal = pow(bA, 3.6) * 0.65 + pow(bB, 4.0) * 0.55;
              sparkleVal = pow(clamp(bA * bB * 1.18, 0.0, 1.0), 2.8);
            } else if (pat < 1.5) {
              // 1: Concentric expanding pulse rings
              float rr = length(gCoord);
              float ringA = 0.5 + 0.5 * cos(rr * 8.5 - uEnchantTime * 4.2);
              float ringB = 0.5 + 0.5 * cos(rr * 15.0 + uEnchantTime * 2.0);
              patternVal = pow(ringA, 4.2) * 0.82 + pow(ringB, 5.0) * 0.32;
              sparkleVal = pow(ringA * ringB, 2.2);
              colorPhase = rr * 0.45 - uEnchantTime * 0.4;
            } else if (pat < 2.5) {
              // 2: Carved geometric diamond rune lattice
              vec2 rUv = gCoord * 2.6 + vec2(uEnchantTime * 0.35, -uEnchantTime * 0.25);
              vec2 rf = abs(fract(rUv) - 0.5);
              float dia = abs((rf.x + rf.y) - 0.42);
              float edge = smoothstep(0.11, 0.01, dia);
              float node = smoothstep(0.18, 0.03, length(rf - vec2(0.0, 0.0)));
              patternVal = edge * 0.85 + node * 0.45;
              sparkleVal = node * (0.55 + 0.45 * sin(uEnchantTime * 5.0 + floor(rUv.x) * 3.1 + floor(rUv.y) * 5.7));
              colorPhase = (rUv.x - rUv.y) * 0.28 - uEnchantTime * 0.22;
            } else if (pat < 3.5) {
              // 3: Rotating solar prism rays
              float ang = atan(gCoord.y, gCoord.x) + uEnchantTime * 0.85;
              float rays = pow(abs(cos(ang * 4.0)), 4.5);
              float fine = pow(abs(sin(ang * 8.0 - uEnchantTime * 1.4)), 6.0);
              patternVal = rays * 0.78 + fine * 0.48;
              sparkleVal = rays * fine * 1.25;
              colorPhase = ang * 0.32 - uEnchantTime * 0.3;
            } else if (pat < 4.5) {
              // 4: Intertwined double-helix ribbons
              float s1 = abs(sin(gCoord.x * 3.6 - uEnchantTime * 2.4) - (fract(gCoord.y * 0.8 + 0.5) - 0.5) * 2.1);
              float s2 = abs(sin(gCoord.x * 3.6 - uEnchantTime * 2.4 + 3.14159) - (fract(gCoord.y * 0.8 + 0.5) - 0.5) * 2.1);
              float h1 = exp(-s1 * 4.2);
              float h2 = exp(-s2 * 4.2);
              patternVal = clamp(h1 + h2, 0.0, 1.2) * 0.85;
              sparkleVal = pow(clamp(h1 * h2 * 3.0, 0.0, 1.0), 1.6);
              colorPhase = smoothstep(0.0, 1.0, h1 / max(0.01, h1 + h2)) * 0.8 + gCoord.x * 0.15;
            } else if (pat < 5.5) {
              // 5: Jagged lightning fracture arcs
              float warp = sin(gCoord.y * 7.5 + uEnchantTime * 6.0) * 0.25 + sin(gCoord.x * 11.0 - uEnchantTime * 8.0) * 0.14;
              float bolt = abs(sin((gCoord.x + gCoord.y * 0.65 + warp) * 6.2 - uEnchantTime * 4.5));
              float core = smoothstep(0.14, 0.01, bolt);
              float halo = exp(-bolt * 7.5);
              patternVal = core * 0.92 + halo * 0.38;
              sparkleVal = core * (0.6 + 0.4 * sin(uEnchantTime * 12.0 + gCoord.y * 9.0));
              colorPhase = warp * 2.2 + gCoord.y * 0.4 - uEnchantTime * 0.55;
            } else if (pat < 6.5) {
              // 6: Crystalline faceted honeycomb / hex grid
              vec2 hUv = gCoord * 2.3;
              vec2 hA = fract(hUv) - 0.5;
              vec2 hB = fract(hUv + 0.5) - 0.5;
              vec2 hG = dot(hA, hA) < dot(hB, hB) ? hA : hB;
              float hDist = max(abs(hG.x) * 0.866025 + abs(hG.y) * 0.5, abs(hG.y));
              float hEdge = smoothstep(0.41, 0.49, hDist);
              float hPulse = 0.5 + 0.5 * sin(uEnchantTime * 3.0 + dot(floor(hUv), vec2(2.3, 4.1)));
              patternVal = hEdge * 0.88 + smoothstep(0.28, 0.05, hDist) * hPulse * 0.35;
              sparkleVal = hEdge * hPulse;
              colorPhase = hDist * 1.4 + dot(hUv, vec2(0.12, -0.08)) - uEnchantTime * 0.2;
            } else {
              // 7: Kaleidoscope lotus petals
              float pAng = atan(gCoord.y, gCoord.x) - uEnchantTime * 0.65;
              float pRad = length(gCoord);
              float petal = 0.5 + 0.5 * cos(pAng * 6.0 + sin(pRad * 5.0 - uEnchantTime * 2.6) * 1.6);
              float ring = 0.5 + 0.5 * cos(pRad * 6.5 - uEnchantTime * 2.4);
              patternVal = pow(petal, 2.4) * 0.65 + pow(ring, 3.0) * 0.45;
              sparkleVal = pow(petal * ring, 2.0) * 1.15;
              colorPhase = pAng * 0.16 + pRad * 0.38 - uEnchantTime * 0.42;
            }
            vec3 rainbowTint = clamp(1.15 * (0.5 + 0.5 * cos(6.28318 * (colorPhase + vec3(0.0, 0.33, 0.67)))), 0.0, 1.0);
            float biWave = clamp(0.5 + 0.5 * sin(colorPhase * 6.28318), 0.0, 1.0);
            vec3 biColorHue = mix(uEnchantColor, uEnchantSecondaryColor, smoothstep(0.22, 0.78, biWave));
            // Subtle harmonic tint shift even on monochrome auras for richer depth
            vec3 monoShift = mix(uEnchantColor * 0.86, mix(uEnchantColor, vec3(1.0), 0.32), smoothstep(0.2, 0.85, biWave));
            vec3 baseHue = mix(monoShift, biColorHue, uEnchantIsBiColor);
            vec3 glintHue = mix(baseHue, rainbowTint, uEnchantRainbow);
            float waveShimmer = patternVal * 0.92 + sparkleVal * 0.95;
            float rimGlow = 0.28 + eFresnel * 0.95;
            float glintMask = clamp(waveShimmer * 0.88 + rimGlow * 0.52, 0.0, 1.45);
            float surfaceLuma = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
            vec3 baseTinted = mix(gl_FragColor.rgb, glintHue * 0.95, clamp(surfaceLuma * 0.5 * glintMask, 0.0, 0.65));
            gl_FragColor.rgb = baseTinted + glintHue * (waveShimmer * 0.72 + eFresnel * 0.55) + vec3(1.0) * sparkleVal * 0.34;
          } else {
            gl_FragColor.rgb += vec3(0.76, 0.8, 0.88) * eFresnel * 0.14;
          }
          `
        );
    };
  }

  private createTesseractEnchantAuraMaterial(uniforms: {
    uEnchantTime: { value: number };
    uEnchantColor: { value: THREE.Color };
    uEnchantRainbow: { value: number };
    uEnchantIsBiColor: { value: number };
    uEnchantSecondaryColor: { value: THREE.Color };
    uEnchantPattern: { value: number };
  }): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: {
        uEnchantTime: uniforms.uEnchantTime,
        uEnchantColor: uniforms.uEnchantColor,
        uEnchantRainbow: uniforms.uEnchantRainbow,
        uEnchantIsBiColor: uniforms.uEnchantIsBiColor,
        uEnchantSecondaryColor: uniforms.uEnchantSecondaryColor,
        uEnchantPattern: uniforms.uEnchantPattern,
      },
      vertexShader: `
        uniform float uEnchantTime;
        uniform float uEnchantPattern;
        varying vec3 vAuraNormal;
        varying vec3 vAuraViewPos;
        varying vec3 vAuraLocalPos;
        void main() {
          float pat = floor(uEnchantPattern + 0.5);
          vec3 displaced = position;
          // Distinct 3D silhouette modulation per aura pattern
          float wave = 0.0;
          if (pat < 0.5) {
            wave = 0.04 * sin(position.y * 5.0 - uEnchantTime * 3.0);
          } else if (pat < 1.5) {
            wave = 0.10 * (0.5 + 0.5 * sin(uEnchantTime * 4.2 + length(position) * 3.0));
          } else if (pat < 2.5) {
            wave = 0.08 * abs(sin(position.y * 6.0 + uEnchantTime * 2.2));
          } else if (pat < 3.5) {
            wave = 0.12 * pow(abs(cos(position.y * 5.0 - uEnchantTime * 3.2)), 2.0);
          } else if (pat < 4.5) {
            wave = 0.11 * sin(position.y * 7.5 - uEnchantTime * 3.8 + position.x * 2.0);
          } else if (pat < 5.5) {
            wave = 0.13 * step(0.45, fract(sin(position.y * 19.0 + floor(uEnchantTime * 10.0)) * 43758.5));
          } else if (pat < 6.5) {
            wave = 0.06 * cos(position.y * 9.0 + uEnchantTime * 2.0);
          } else {
            wave = 0.11 * (0.5 + 0.5 * sin(position.y * 6.0 - uEnchantTime * 2.6) * cos(position.x * 4.0 + uEnchantTime * 2.0));
          }
          displaced += normal * wave * 0.35;
          vAuraLocalPos = displaced;
          vec4 mvPos = vec4(displaced, 1.0);
          #ifdef USE_INSTANCING
            mvPos = instanceMatrix * mvPos;
            vAuraNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal);
          #else
            vAuraNormal = normalize(normalMatrix * normal);
          #endif
          mvPos = modelViewMatrix * mvPos;
          vAuraViewPos = -mvPos.xyz;
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uEnchantTime;
        uniform vec3 uEnchantColor;
        uniform float uEnchantRainbow;
        uniform float uEnchantIsBiColor;
        uniform vec3 uEnchantSecondaryColor;
        uniform float uEnchantPattern;
        varying vec3 vAuraNormal;
        varying vec3 vAuraViewPos;
        varying vec3 vAuraLocalPos;
        void main() {
          vec3 vDir = normalize(vAuraViewPos);
          float ndv = clamp(abs(dot(normalize(vAuraNormal), vDir)), 0.0, 1.0);
          float rim = pow(1.0 - ndv, 1.45);
          vec2 gUv = vAuraViewPos.xy * 1.1 + vec2(vAuraViewPos.z * 0.35, -vAuraViewPos.z * 0.28);
          float pat = floor(uEnchantPattern + 0.5);
          float shimmer = 0.25;
          float colorPhase = gUv.x * 0.32 + gUv.y * 0.28 - uEnchantTime * 0.35;
          if (pat < 0.5) {
            float w1 = 0.5 + 0.5 * sin(gUv.x * 5.0 + gUv.y * 2.9 - uEnchantTime * 3.1);
            float w2 = 0.5 + 0.5 * sin(gUv.x * -3.5 + gUv.y * 5.5 + uEnchantTime * 2.25);
            shimmer = pow(w1, 3.5) * 0.65 + pow(w2, 3.8) * 0.55 + 0.22;
          } else if (pat < 1.5) {
            float rr = length(gUv);
            float ring = 0.5 + 0.5 * cos(rr * 8.5 - uEnchantTime * 4.2);
            shimmer = pow(ring, 3.2) * 0.95 + 0.18;
            colorPhase = rr * 0.45 - uEnchantTime * 0.4;
          } else if (pat < 2.5) {
            vec2 rf = abs(fract(gUv * 2.6 + vec2(uEnchantTime * 0.3, -uEnchantTime * 0.2)) - 0.5);
            float dia = smoothstep(0.14, 0.02, abs((rf.x + rf.y) - 0.42));
            shimmer = dia * 0.98 + 0.18;
            colorPhase = (gUv.x - gUv.y) * 0.35 - uEnchantTime * 0.22;
          } else if (pat < 3.5) {
            float ang = atan(gUv.y, gUv.x) + uEnchantTime * 0.85;
            shimmer = pow(abs(cos(ang * 4.0)), 3.2) * 0.92 + 0.2;
            colorPhase = ang * 0.32 - uEnchantTime * 0.3;
          } else if (pat < 4.5) {
            float h1 = exp(-abs(sin(gUv.x * 3.6 - uEnchantTime * 2.4) - (fract(gUv.y * 0.8 + 0.5) - 0.5) * 2.1) * 3.8);
            float h2 = exp(-abs(sin(gUv.x * 3.6 - uEnchantTime * 2.4 + 3.14159) - (fract(gUv.y * 0.8 + 0.5) - 0.5) * 2.1) * 3.8);
            shimmer = clamp(h1 + h2, 0.0, 1.2) * 0.9 + 0.18;
            colorPhase = smoothstep(0.0, 1.0, h1 / max(0.01, h1 + h2)) * 0.8 + gUv.x * 0.15;
          } else if (pat < 5.5) {
            float warp = sin(gUv.y * 7.5 + uEnchantTime * 6.0) * 0.25;
            float bolt = smoothstep(0.18, 0.02, abs(sin((gUv.x + gUv.y * 0.65 + warp) * 6.2 - uEnchantTime * 4.5)));
            shimmer = bolt * 1.05 + 0.16;
            colorPhase = warp * 2.2 + gUv.y * 0.4 - uEnchantTime * 0.55;
          } else if (pat < 6.5) {
            vec2 hUv = gUv * 2.3;
            vec2 hA = fract(hUv) - 0.5;
            vec2 hB = fract(hUv + 0.5) - 0.5;
            vec2 hG = dot(hA, hA) < dot(hB, hB) ? hA : hB;
            float hDist = max(abs(hG.x) * 0.866025 + abs(hG.y) * 0.5, abs(hG.y));
            shimmer = smoothstep(0.36, 0.50, hDist) * 0.95 + 0.18;
            colorPhase = hDist * 1.4 - uEnchantTime * 0.2;
          } else {
            float pAng = atan(gUv.y, gUv.x) - uEnchantTime * 0.65;
            float pRad = length(gUv);
            float petal = 0.5 + 0.5 * cos(pAng * 6.0 + sin(pRad * 5.0 - uEnchantTime * 2.6) * 1.6);
            shimmer = pow(petal, 2.2) * 0.92 + 0.22;
            colorPhase = pAng * 0.16 + pRad * 0.38 - uEnchantTime * 0.42;
          }
          vec3 rainbow = clamp(1.15 * (0.5 + 0.5 * cos(6.28318 * (colorPhase + vec3(0.0, 0.33, 0.67)))), 0.0, 1.0);
          float biW = clamp(0.5 + 0.5 * sin(colorPhase * 6.28318), 0.0, 1.0);
          vec3 biHue = mix(uEnchantColor, uEnchantSecondaryColor, smoothstep(0.22, 0.78, biW));
          vec3 monoShift = mix(uEnchantColor * 0.84, mix(uEnchantColor, vec3(1.0), 0.34), smoothstep(0.2, 0.85, biW));
          vec3 baseH = mix(monoShift, biHue, uEnchantIsBiColor);
          vec3 hue = mix(baseH, rainbow, uEnchantRainbow);
          float alpha = clamp((0.14 + rim * 0.46) * shimmer, 0.0, 0.62);
          gl_FragColor = vec4(hue * (0.95 + shimmer * 0.65), alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
    });
  }

  private renderCoopAllySkinSlot(
    slotIdx: number,
    timeSec: number,
    edgeT: number,
    colorId: TesseractColorId,
    materialId: TesseractMaterialId,
    energyColorId: EnergyColorId,
    enchantEnabled: boolean,
    enchantColorId: EnchantmentColorId | undefined,
    opts: {
      isGhost: boolean;
      isShield: boolean;
      isDodging: boolean;
      inZapFlash: boolean;
      allyEdgeIdx: number;
      allyShieldIdx: number;
    }
  ): { allyEdgeIdx: number; allyShieldIdx: number } {
    const { isGhost, isShield, isDodging, inZapFlash } = opts;
    let { allyEdgeIdx, allyShieldIdx } = opts;

    const colorDef = getTesseractColorDef(colorId);
    const matDef = getTesseractMaterialDef(materialId);
    const eColor = getEnergyColorDef(energyColorId);
    const enchDef = getEnchantmentColorDef(enchantColorId ?? 'arcane_violet');
    const hasEnchant = !isGhost && Boolean(enchantEnabled);

    const skinMesh = this.coopAllySkinMeshes[slotIdx];
    const jointMesh = this.coopAllyJointMeshes[slotIdx];
    const auraMesh = this.coopAllyEnchantAuraMeshes[slotIdx];
    const skinMat = this.coopAllySkinMats[slotIdx];
    const enchUniforms = this.coopAllyEnchantUniforms[slotIdx];

    skinMat.color.setHex(isGhost ? 0x94a3b8 : colorDef.hex);
    skinMat.metalness = isGhost ? 0.1 : matDef.metalness;
    skinMat.roughness = isGhost ? 0.7 : matDef.roughness;
    skinMat.clearcoat = isGhost ? 0 : (matDef.clearcoat ?? 0);
    skinMat.clearcoatRoughness = matDef.clearcoatRoughness ?? 0.2;
    skinMat.iridescence = isGhost ? 0 : (matDef.iridescence ?? 0);
    skinMat.iridescenceIOR = matDef.iridescenceIOR ?? 1.3;
    skinMat.sheen = isGhost ? 0 : (matDef.sheen ?? 0);
    skinMat.sheenRoughness = matDef.sheenRoughness ?? 0.5;
    skinMat.sheenColor.setHex(isGhost ? 0x94a3b8 : colorDef.hex).lerp(_color.setHex(0xffffff), 0.45);
    const wantTrans = isGhost || matDef.transparent;
    if (skinMat.transparent !== wantTrans) {
      skinMat.transparent = wantTrans;
      skinMat.needsUpdate = true;
    }
    skinMat.opacity = isGhost ? 0.42 : matDef.opacity;
    if (isDodging || inZapFlash) {
      skinMat.emissive.setHex(0x38bdf8);
      skinMat.emissiveIntensity = isDodging ? 0.95 : 0.55;
    } else {
      skinMat.emissive.setHex(0x000000);
      skinMat.emissiveIntensity = 0;
    }

    enchUniforms.uEnchantActive.value = hasEnchant ? 1.0 : 0.0;
    enchUniforms.uEnchantTime.value = timeSec;
    enchUniforms.uEnchantColor.value.setHex(enchDef.hex);
    enchUniforms.uEnchantRainbow.value = enchDef.isRainbow ? 1.0 : 0.0;
    enchUniforms.uEnchantIsBiColor.value = enchDef.isBiColor ? 1.0 : 0.0;
    if (enchDef.secondaryHex) {
      enchUniforms.uEnchantSecondaryColor.value.setHex(enchDef.secondaryHex);
    }
    enchUniforms.uEnchantPattern.value = enchDef.patternId ?? 0;

    const innerPulse = 0.88 + Math.sin(timeSec * 4.0) * 0.12;
    const showStatusOverlay = isShield || isGhost || isDodging || inZapFlash;

    for (let eIdx = 0; eIdx < 32; eIdx++) {
      const [ia, ib] = TESSERACT_EDGES[eIdx];
      const va = this.coopAllyProjected4D[ia];
      const vb = this.coopAllyProjected4D[ib];
      _pos.addVectors(va, vb).multiplyScalar(0.5);
      _dir.subVectors(vb, va);
      const len = _dir.length() || 0.01;
      _dir.divideScalar(len);
      _quat.setFromUnitVectors(_up, _dir);

      _scale.set(edgeT, len + edgeT * 0.45, edgeT);
      _mat4.compose(_pos, _quat, _scale);
      skinMesh.setMatrixAt(eIdx, _mat4);

      if (hasEnchant) {
        _scale.set(edgeT * 1.36, len + edgeT * 0.65, edgeT * 1.36);
        _mat4.compose(_pos, _quat, _scale);
        auraMesh.setMatrixAt(eIdx, _mat4);
      }

      _scale.set(edgeT * 0.34, len + edgeT * 0.08, edgeT * 0.34);
      _mat4.compose(_pos, _quat, _scale);
      this.coopAllyInnerInst.setMatrixAt(allyEdgeIdx, _mat4);
      if (isDodging) {
        _color.setHex(0xffffff);
      } else if (isGhost) {
        _color.setHex(0x67e8f9);
      } else if (energyColorId === 'prism_classic') {
        _color.setHex(0xffffff);
      } else {
        _color.setHex(eColor.hex).multiplyScalar(innerPulse);
      }
      this.coopAllyInnerInst.setColorAt(allyEdgeIdx, _color);
      allyEdgeIdx++;

      if (showStatusOverlay) {
        const jitter = isDodging ? 1.56 + Math.sin(timeSec * 42 + eIdx) * 0.26 : 1.48;
        _scale.set(edgeT * jitter, len + edgeT * 0.58, edgeT * jitter);
        _mat4.compose(_pos, _quat, _scale);
        this.coopAllyShieldInst.setMatrixAt(allyShieldIdx, _mat4);
        _color.setHex(
          isDodging || inZapFlash
            ? eIdx % 2 === 0
              ? 0x38bdf8
              : 0xffffff
            : isGhost
              ? 0x38bdf8
              : 0xffffff
        );
        this.coopAllyShieldInst.setColorAt(allyShieldIdx, _color);
        allyShieldIdx++;
      }
    }

    skinMesh.count = 32;
    skinMesh.instanceMatrix.needsUpdate = true;

    const jointSize = edgeT * 1.18;
    _quat.identity();
    _scale.setScalar(jointSize);
    for (let j = 0; j < 16; j++) {
      _mat4.compose(this.coopAllyProjected4D[j], _quat, _scale);
      jointMesh.setMatrixAt(j, _mat4);
    }
    jointMesh.count = 16;
    jointMesh.instanceMatrix.needsUpdate = true;

    if (hasEnchant) {
      auraMesh.count = 32;
      auraMesh.instanceMatrix.needsUpdate = true;
    } else {
      auraMesh.count = 0;
    }

    return { allyEdgeIdx, allyShieldIdx };
  }

  private createSimplePool(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    maxCount: number
  ): THREE.InstancedMesh {
    this.disposableGeos.push(geo);
    const mesh = new THREE.InstancedMesh(geo, mat, maxCount);
    mesh.count = 0;
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    this.allSimplePools.push(mesh);
    return mesh;
  }

  private createOutlinedPool(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    maxCount: number,
    outlineThickness: number,
    castShadow: boolean,
    customOutlineMat?: THREE.Material
  ): OutlinedInstancedPool {
    const hullGeo = createInvertedHullGeometry(geo, outlineThickness);
    this.disposableGeos.push(geo, hullGeo);

    const main = new THREE.InstancedMesh(geo, mat, maxCount);
    main.count = 0;
    main.frustumCulled = false;
    main.castShadow = castShadow;
    main.receiveShadow = castShadow;

    const outline = new THREE.InstancedMesh(hullGeo, customOutlineMat ?? this.outlineMat, maxCount);
    outline.count = 0;
    outline.frustumCulled = false;
    outline.castShadow = false;
    outline.receiveShadow = false;

    this.scene.add(main);
    this.scene.add(outline);
    const pool = { main, outline };
    this.allOutlinedPools.push(pool);
    return pool;
  }

  private createOutlinedMesh(
    sourceGeo: THREE.BufferGeometry,
    mat: THREE.Material,
    outlineThickness: number,
    castShadow = true
  ): THREE.Group {
    const flatGeo = toFlatGeometry(sourceGeo);
    const hullGeo = createInvertedHullGeometry(flatGeo, outlineThickness);
    this.disposableGeos.push(flatGeo, hullGeo);

    const group = new THREE.Group();
    const main = new THREE.Mesh(flatGeo, mat);
    main.castShadow = castShadow;
    main.receiveShadow = castShadow;

    const hull = new THREE.Mesh(hullGeo, this.outlineMat);
    hull.castShadow = false;
    hull.receiveShadow = false;

    group.add(main, hull);
    return group;
  }

  private acquireBossRig(kind: BossKind, entityId: number): BossRigInstance {
    // 1. Prefer an unassigned rig of the exact same BossKind
    for (let i = 0; i < this.bossRigPool.length; i++) {
      const rig = this.bossRigPool[i];
      if (rig.kind === kind && rig.assignedId === -1) {
        rig.assignedId = entityId;
        return rig;
      }
    }
    // 2. Otherwise build a new composite rig for this BossKind (cached in pool for reuse)
    const fresh = this.buildBossRig(kind);
    fresh.assignedId = entityId;
    this.bossRigPool.push(fresh);
    return fresh;
  }

  private buildBossRig(kind: BossKind): BossRigInstance {
    // Distinct per-boss PBR identity palette aligned to the 5 Geometric Factions
    const BOSS_PALETTES: Record<
      BossKind,
      {
        dark: number;
        darkMetal: number;
        darkRough: number;
        light: number;
        lightMetal: number;
        lightRough: number;
        accent: number;
        emissive?: number;
        sigilSegs: number;
      }
    > = {
      // 1. Cubes Realms — Chamfered/Stepped Cubic Monoliths
      boss_architect: { dark: 0x1e222b, darkMetal: 0.72, darkRough: 0.34, light: 0xcfd5de, lightMetal: 0.85, lightRough: 0.24, accent: 0x38bdf8, sigilSegs: 4 },
      boss_seraph: { dark: 0x2c2822, darkMetal: 0.35, darkRough: 0.58, light: 0xf0eadc, lightMetal: 0.82, lightRough: 0.22, accent: 0xfde68a, emissive: 0x4b3b18, sigilSegs: 4 },
      boss_leviathan: { dark: 0x262930, darkMetal: 0.82, darkRough: 0.42, light: 0x8e96a3, lightMetal: 0.78, lightRough: 0.32, accent: 0xf43f5e, sigilSegs: 4 },
      // 2. Tetrahedron City — Sharp 3-Faced Pyramids & Blades
      boss_mirage: { dark: 0x241d1c, darkMetal: 0.45, darkRough: 0.62, light: 0xc79263, lightMetal: 0.55, lightRough: 0.44, accent: 0xfb7185, sigilSegs: 3 },
      boss_dunespire: { dark: 0x3d2e1e, darkMetal: 0.68, darkRough: 0.48, light: 0xe0aa54, lightMetal: 0.86, lightRough: 0.26, accent: 0xfbbf24, emissive: 0x3d2805, sigilSegs: 3 },
      boss_sirocco: { dark: 0x233835, darkMetal: 0.72, darkRough: 0.42, light: 0xd8a84e, lightMetal: 0.88, lightRough: 0.22, accent: 0x2dd4bf, sigilSegs: 3 },
      // 3. Torus Arena — Concentric & Gyroscopic Toroids
      boss_eclipse: { dark: 0x11121a, darkMetal: 0.88, darkRough: 0.20, light: 0x5c6375, lightMetal: 0.90, lightRough: 0.25, accent: 0xfde047, emissive: 0x453506, sigilSegs: 32 },
      boss_abyssal_bell: { dark: 0x1b242c, darkMetal: 0.76, darkRough: 0.36, light: 0x5d828a, lightMetal: 0.80, lightRough: 0.28, accent: 0x22d3ee, sigilSegs: 32 },
      boss_null_hydra: { dark: 0x161426, darkMetal: 0.65, darkRough: 0.34, light: 0x6b5c8c, lightMetal: 0.74, lightRough: 0.30, accent: 0xe879f9, sigilSegs: 24 },
      // 4. Octahedron Citadel — Twin-Pyramid Diamonds & Crystals
      boss_bridgebreaker: { dark: 0x1f2124, darkMetal: 0.86, darkRough: 0.38, light: 0x767c85, lightMetal: 0.84, lightRough: 0.28, accent: 0xf59e0b, emissive: 0x3d2202, sigilSegs: 4 },
      boss_maelstrom: { dark: 0x17202b, darkMetal: 0.80, darkRough: 0.28, light: 0x7ea2c9, lightMetal: 0.90, lightRough: 0.18, accent: 0x00e5ff, sigilSegs: 8 },
      boss_sovereign: { dark: 0x121218, darkMetal: 0.92, darkRough: 0.18, light: 0xeab308, lightMetal: 0.96, lightRough: 0.16, accent: 0xfff8dc, emissive: 0x523b08, sigilSegs: 8 },
      // 5. Pylon Sanctuary — Monumental Pillars & Arches
      boss_caryatid: { dark: 0x3b3936, darkMetal: 0.18, darkRough: 0.76, light: 0xeae4d6, lightMetal: 0.25, lightRough: 0.54, accent: 0x34d399, sigilSegs: 6 },
      boss_keystone: { dark: 0x272a32, darkMetal: 0.78, darkRough: 0.38, light: 0xc8c2b4, lightMetal: 0.32, lightRough: 0.62, accent: 0xf97316, emissive: 0x3d1904, sigilSegs: 4 },
      boss_architrave: { dark: 0x363038, darkMetal: 0.32, darkRough: 0.68, light: 0xd8cfc4, lightMetal: 0.42, lightRough: 0.48, accent: 0xa78bfa, sigilSegs: 4 },
      // 6. Les Sabliers — Gilded Bronze, Deep Celestial Slate & Temporal Blue
      boss_chronos_sovereign: { dark: 0x1e2538, darkMetal: 0.86, darkRough: 0.24, light: 0xd4af37, lightMetal: 0.94, lightRough: 0.18, accent: 0x38bdf8, emissive: 0x3b2a06, sigilSegs: 12 },
      boss_paradox_astrolabe: { dark: 0x192030, darkMetal: 0.82, darkRough: 0.22, light: 0xe6be5a, lightMetal: 0.92, lightRough: 0.18, accent: 0x2dd4bf, emissive: 0x0c344a, sigilSegs: 12 },
    };
    const pal = BOSS_PALETTES[kind] ?? BOSS_PALETTES.boss_sovereign;

    const darkMat = new THREE.MeshStandardMaterial({
      color: pal.dark,
      metalness: pal.darkMetal,
      roughness: pal.darkRough,
      emissive: pal.emissive ?? 0x000000,
      emissiveIntensity: pal.emissive ? 0.32 : 0,
    });
    const lightMat = new THREE.MeshStandardMaterial({
      color: pal.light,
      metalness: pal.lightMetal,
      roughness: pal.lightRough,
    });
    const accentMat = new THREE.MeshBasicMaterial({
      color: pal.accent,
      toneMapped: false,
    });
    const sigilMat = new THREE.MeshBasicMaterial({
      color: pal.accent,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const auraMat = new THREE.MeshBasicMaterial({
      color: pal.accent,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.disposableMats.push(darkMat, lightMat, accentMat, sigilMat, auraMat);

    const group = new THREE.Group();
    const orbiters: THREE.Group[] = [];
    let primary: THREE.Group;
    let ringA: THREE.Group | undefined;
    let ringB: THREE.Group | undefined;
    let ringC: THREE.Group | undefined;
    let sigil: THREE.Mesh;
    let outerSigil: THREE.Mesh | undefined;
    let shadowSize = 5.6;
    let baseY = 0.42;

    const addSigil = (innerR: number, outerR: number, segs: number): THREE.Mesh => {
      const sigilGeo = new THREE.RingGeometry(innerR, outerR, segs);
      sigilGeo.rotateX(-Math.PI / 2);
      this.disposableGeos.push(sigilGeo);
      const mesh = new THREE.Mesh(sigilGeo, sigilMat);
      mesh.position.y = 0.06;
      group.add(mesh);

      const outerGeo = new THREE.RingGeometry(outerR + 0.45, outerR + 0.62, pal.sigilSegs);
      outerGeo.rotateX(-Math.PI / 2);
      this.disposableGeos.push(outerGeo);
      outerSigil = new THREE.Mesh(outerGeo, sigilMat);
      outerSigil.position.y = 0.05;
      group.add(outerSigil);
      return mesh;
    };

    // Cinematic vertical arrival pillar (fades after spawn, gently pulses at low HP)
    const auraGeo = new THREE.CylinderGeometry(1.15, 2.55, 26, 16, 1, true);
    this.disposableGeos.push(auraGeo);
    const auraBeam = new THREE.Mesh(auraGeo, auraMat);
    auraBeam.position.y = 13.0;
    auraBeam.visible = false;
    group.add(auraBeam);

    // Avoid allocating a dynamic THREE.PointLight per boss (which triggers full-scene WebGL shader recompilation on spawn);
    // boss glow radiates cleanly through the emissive aura beam & fixed analytic light pool instead.
    const accentLight: THREE.PointLight | undefined = undefined;

    switch (kind) {
      // ==================== FACTION 1: CUBES REALMS ====================
      case 'boss_architect': {
        // Nested Monolithic Cube Citadel + rotating glowing cube core + square frame + 4 cube bastions
        const outerCube = this.createOutlinedMesh(new THREE.BoxGeometry(2.7, 2.7, 2.7), darkMat, 0.24);
        outerCube.position.y = 2.5;
        group.add(outerCube);
        primary = this.createOutlinedMesh(new THREE.BoxGeometry(1.45, 1.45, 1.45), accentMat, 0.16, false);
        primary.position.y = 2.5;
        group.add(primary);
        const sqFrameGeo = new THREE.TorusGeometry(2.85, 0.22, 4, 4);
        sqFrameGeo.rotateX(Math.PI / 2);
        ringA = this.createOutlinedMesh(sqFrameGeo, lightMat, 0.14, false);
        ringA.position.y = 2.25;
        group.add(ringA);
        const tiltSqGeo = new THREE.TorusGeometry(3.45, 0.14, 4, 4);
        ringB = this.createOutlinedMesh(tiltSqGeo, accentMat, 0.11, false);
        ringB.position.y = 2.55;
        group.add(ringB);
        ringC = this.createOutlinedMesh(new THREE.BoxGeometry(1.05, 1.05, 1.05), lightMat, 0.17);
        ringC.position.y = 4.95;
        group.add(ringC);
        const bastionGeo = new THREE.BoxGeometry(0.86, 2.15, 0.86);
        for (let i = 0; i < 4; i++) {
          const col = this.createOutlinedMesh(bastionGeo, darkMat, 0.15);
          orbiters.push(col);
          group.add(col);
        }
        sigil = addSigil(2.8, 3.3, 4);
        shadowSize = 5.6;
        baseY = 0.42;
        break;
      }

      case 'boss_seraph': {
        // Cuboctahedral Gyro-Frame: spinning glowing core cube inside 3 tilted square-frames + 6 wing cube-slabs
        primary = this.createOutlinedMesh(new THREE.BoxGeometry(1.65, 1.65, 1.65), accentMat, 0.18, true);
        primary.position.y = 2.85;
        group.add(primary);
        ringA = this.createOutlinedMesh(new THREE.TorusGeometry(2.25, 0.18, 4, 4), lightMat, 0.13, false);
        ringA.position.y = 2.85;
        group.add(ringA);
        ringB = this.createOutlinedMesh(new THREE.TorusGeometry(2.95, 0.16, 4, 4), darkMat, 0.13, false);
        ringB.position.y = 2.85;
        group.add(ringB);
        ringC = this.createOutlinedMesh(new THREE.TorusGeometry(3.55, 0.12, 4, 4), accentMat, 0.1, false);
        ringC.position.y = 2.85;
        group.add(ringC);
        const slabGeo = new THREE.BoxGeometry(0.42, 1.75, 0.92);
        for (let i = 0; i < 6; i++) {
          const w = this.createOutlinedMesh(slabGeo, i % 2 === 0 ? lightMat : darkMat, 0.14);
          orbiters.push(w);
          group.add(w);
        }
        sigil = addSigil(2.7, 3.15, 4);
        shadowSize = 5.4;
        baseY = 0.55;
        break;
      }

      case 'boss_leviathan': {
        // Colossal Stepped Cube Fortress (3 stacked cube tiers + crown cube + 6 heavy cube monolith shields)
        const baseTier = this.createOutlinedMesh(new THREE.BoxGeometry(4.1, 1.35, 4.1), darkMat, 0.24);
        baseTier.position.y = 1.05;
        group.add(baseTier);
        const midTier = this.createOutlinedMesh(new THREE.BoxGeometry(3.0, 1.4, 3.0), lightMat, 0.2);
        midTier.position.y = 2.45;
        group.add(midTier);
        primary = this.createOutlinedMesh(new THREE.BoxGeometry(1.75, 1.35, 1.75), accentMat, 0.16, false);
        primary.position.y = 3.8;
        group.add(primary);
        ringA = this.createOutlinedMesh(new THREE.BoxGeometry(1.25, 1.25, 1.25), darkMat, 0.18);
        ringA.position.y = 5.25;
        group.add(ringA);
        const shieldGeo = new THREE.BoxGeometry(0.75, 2.25, 1.35);
        for (let i = 0; i < 6; i++) {
          const slab = this.createOutlinedMesh(shieldGeo, i % 2 === 0 ? darkMat : lightMat, 0.16);
          orbiters.push(slab);
          group.add(slab);
        }
        sigil = addSigil(3.2, 3.75, 4);
        shadowSize = 6.4;
        baseY = 0.2;
        break;
      }

      // ==================== FACTION 2: TETRAHEDRON CITY ====================
      case 'boss_mirage': {
        // Twin Opposed Mirage Tetrahedra (3-sided sharp pyramids) + crimson prism core + 4 spinning triangular shard blades
        const lowerTetra = this.createOutlinedMesh(new THREE.ConeGeometry(1.65, 2.35, 3), darkMat, 0.2);
        lowerTetra.rotation.x = Math.PI;
        lowerTetra.position.y = 1.4;
        group.add(lowerTetra);
        const upperTetra = this.createOutlinedMesh(new THREE.ConeGeometry(1.45, 2.85, 3), lightMat, 0.2);
        upperTetra.position.y = 4.9;
        ringA = upperTetra;
        group.add(upperTetra);
        primary = this.createOutlinedMesh(new THREE.ConeGeometry(0.95, 1.4, 3), accentMat, 0.15, false);
        primary.position.y = 3.1;
        group.add(primary);
        const bladeGeo = new THREE.ConeGeometry(0.46, 2.0, 3);
        for (let i = 0; i < 4; i++) {
          const sh = this.createOutlinedMesh(bladeGeo, i % 2 === 0 ? darkMat : lightMat, 0.13);
          orbiters.push(sh);
          group.add(sh);
        }
        sigil = addSigil(2.5, 2.95, 3);
        shadowSize = 5.0;
        baseY = 0.45;
        break;
      }

      case 'boss_dunespire': {
        // Monumental Hourglass Tetrahedra + triangular halo + 4 orbiting tetra spikes
        const botTetra = this.createOutlinedMesh(new THREE.ConeGeometry(2.45, 2.4, 3), darkMat, 0.24);
        botTetra.position.y = 1.3;
        group.add(botTetra);
        const topTetraGeo = new THREE.ConeGeometry(2.25, 2.65, 3);
        topTetraGeo.rotateX(Math.PI);
        ringA = this.createOutlinedMesh(topTetraGeo, lightMat, 0.22);
        ringA.position.y = 4.35;
        group.add(ringA);
        primary = this.createOutlinedMesh(new THREE.ConeGeometry(1.05, 1.55, 3), accentMat, 0.15, false);
        primary.position.y = 2.85;
        group.add(primary);
        const triHaloGeo = new THREE.TorusGeometry(3.15, 0.2, 4, 3);
        triHaloGeo.rotateX(Math.PI / 2);
        ringB = this.createOutlinedMesh(triHaloGeo, darkMat, 0.14, false);
        ringB.position.y = 2.85;
        group.add(ringB);
        const spikeGeo = new THREE.ConeGeometry(0.48, 1.9, 3);
        for (let i = 0; i < 4; i++) {
          const sp = this.createOutlinedMesh(spikeGeo, lightMat, 0.14);
          orbiters.push(sp);
          group.add(sp);
        }
        sigil = addSigil(3.0, 3.55, 3);
        shadowSize = 6.0;
        baseY = 0.28;
        break;
      }

      case 'boss_sirocco': {
        // Double Triangular-Prism Spire + Counter-Rotating Tri-Blade Pyramid Rotors
        primary = this.createOutlinedMesh(new THREE.CylinderGeometry(0.85, 0.85, 4.4, 3), darkMat, 0.2);
        primary.position.y = 2.6;
        group.add(primary);
        const makeTriRotor = (mat: THREE.Material, yPos: number) => {
          const tGroup = new THREE.Group();
          tGroup.position.y = yPos;
          const armGeo = new THREE.ConeGeometry(0.55, 2.75, 3);
          for (let k = 0; k < 3; k++) {
            const ang = (k / 3) * Math.PI * 2;
            const arm = this.createOutlinedMesh(armGeo, mat, 0.14);
            arm.rotation.z = -Math.PI / 2;
            arm.rotation.y = ang;
            arm.position.set(Math.cos(ang) * 1.55, 0, Math.sin(ang) * 1.55);
            tGroup.add(arm);
          }
          group.add(tGroup);
          return tGroup;
        };
        ringA = makeTriRotor(lightMat, 2.0);
        ringB = makeTriRotor(darkMat, 3.45);
        const capGeo = new THREE.TorusGeometry(3.25, 0.14, 4, 3);
        capGeo.rotateX(Math.PI / 2);
        ringC = this.createOutlinedMesh(capGeo, accentMat, 0.1, false);
        ringC.position.y = 2.7;
        group.add(ringC);
        sigil = addSigil(2.9, 3.4, 3);
        shadowSize = 5.8;
        baseY = 0.4;
        break;
      }

      // ==================== FACTION 3: TORUS ARENA ====================
      case 'boss_eclipse': {
        // Pitch-obsidian void core inside 2 intersecting golden/steel torus rings + 4 curved half-torus crescents
        primary = this.createOutlinedMesh(new THREE.SphereGeometry(1.65, 16, 12), darkMat, 0.22);
        primary.position.y = 2.85;
        group.add(primary);
        ringA = this.createOutlinedMesh(new THREE.TorusGeometry(2.75, 0.22, 8, 28), accentMat, 0.13, false);
        ringA.position.y = 2.85;
        group.add(ringA);
        ringB = this.createOutlinedMesh(new THREE.TorusGeometry(3.4, 0.16, 8, 32), lightMat, 0.12, false);
        ringB.position.y = 2.85;
        group.add(ringB);
        const arcGeo = new THREE.TorusGeometry(0.9, 0.2, 6, 14, Math.PI);
        for (let i = 0; i < 4; i++) {
          const cr = this.createOutlinedMesh(arcGeo, i % 2 === 0 ? accentMat : lightMat, 0.13);
          orbiters.push(cr);
          group.add(cr);
        }
        sigil = addSigil(2.8, 3.35, 32);
        shadowSize = 5.8;
        baseY = 0.45;
        break;
      }

      case 'boss_abyssal_bell': {
        // Stacked Monumental Toroid Resonator Bell + central pulsing torus clapper + twin ground shock toroids
        const botTorusGeo = new THREE.TorusGeometry(2.45, 0.45, 10, 28);
        botTorusGeo.rotateX(Math.PI / 2);
        const midTorusGeo = new THREE.TorusGeometry(1.85, 0.4, 10, 26);
        midTorusGeo.rotateX(Math.PI / 2);
        const topTorusGeo = new THREE.TorusGeometry(1.18, 0.34, 10, 22);
        topTorusGeo.rotateX(Math.PI / 2);
        const tBot = this.createOutlinedMesh(botTorusGeo, lightMat, 0.2);
        tBot.position.y = 1.95;
        const tMid = this.createOutlinedMesh(midTorusGeo, darkMat, 0.2);
        tMid.position.y = 3.05;
        const tTop = this.createOutlinedMesh(topTorusGeo, lightMat, 0.18);
        tTop.position.y = 4.05;
        group.add(tBot, tMid, tTop);
        primary = this.createOutlinedMesh(new THREE.TorusGeometry(0.85, 0.26, 8, 20), accentMat, 0.16, false);
        primary.position.y = 1.75;
        group.add(primary);
        const sr1 = new THREE.TorusGeometry(3.2, 0.16, 8, 28);
        sr1.rotateX(Math.PI / 2);
        ringA = this.createOutlinedMesh(sr1, accentMat, 0.1, false);
        ringA.position.y = 1.05;
        group.add(ringA);
        const sr2 = new THREE.TorusGeometry(3.9, 0.12, 8, 32);
        sr2.rotateX(Math.PI / 2);
        ringB = this.createOutlinedMesh(sr2, lightMat, 0.1, false);
        ringB.position.y = 0.62;
        group.add(ringB);
        sigil = addSigil(3.1, 3.65, 32);
        shadowSize = 6.2;
        baseY = 0.35;
        break;
      }

      case 'boss_null_hydra': {
        // Central Void Nexus Torus + Outer Orbital Torus + 3 Gyroscopic Double-Torus Hydra Heads
        primary = this.createOutlinedMesh(new THREE.TorusGeometry(1.45, 0.24, 8, 24), accentMat, 0.14, false);
        primary.position.y = 2.65;
        group.add(primary);
        const ringGeo = new THREE.TorusGeometry(2.85, 0.14, 8, 28);
        ringGeo.rotateX(Math.PI / 2);
        ringA = this.createOutlinedMesh(ringGeo, lightMat, 0.12, false);
        ringA.position.y = 2.65;
        group.add(ringA);
        const headOuterGeo = new THREE.TorusGeometry(0.95, 0.2, 8, 18);
        const headInnerGeo = new THREE.TorusGeometry(0.55, 0.14, 6, 16);
        headInnerGeo.rotateY(Math.PI / 2);
        for (let i = 0; i < 3; i++) {
          const headGroup = new THREE.Group();
          const hOut = this.createOutlinedMesh(headOuterGeo, i === 0 ? lightMat : darkMat, 0.15);
          const hIn = this.createOutlinedMesh(headInnerGeo, accentMat, 0.1, false);
          headGroup.add(hOut, hIn);
          orbiters.push(headGroup);
          group.add(headGroup);
        }
        sigil = addSigil(2.8, 3.3, 24);
        shadowSize = 5.8;
        baseY = 0.45;
        break;
      }

      // ==================== FACTION 4: OCTAHEDRON CITADEL ====================
      case 'boss_bridgebreaker': {
        // Elongated Twin-Pyramid Octahedron Hull + Dual Flanking Octahedra + 4 Crystalline Octahedron Wing Fins
        const centerOcta = this.createOutlinedMesh(new THREE.OctahedronGeometry(2.15, 0), darkMat, 0.22);
        centerOcta.scale.set(1.25, 1.35, 1.65);
        centerOcta.position.y = 2.55;
        const leftOcta = this.createOutlinedMesh(new THREE.OctahedronGeometry(1.18, 0), lightMat, 0.18);
        leftOcta.position.set(-2.25, 2.25, 0);
        const rightOcta = this.createOutlinedMesh(new THREE.OctahedronGeometry(1.18, 0), lightMat, 0.18);
        rightOcta.position.set(2.25, 2.25, 0);
        group.add(centerOcta, leftOcta, rightOcta);
        primary = this.createOutlinedMesh(new THREE.OctahedronGeometry(1.05, 0), accentMat, 0.18);
        primary.scale.set(0.85, 1.55, 0.85);
        primary.position.y = 4.65;
        group.add(primary);
        const finGeo = new THREE.OctahedronGeometry(0.82, 0);
        finGeo.scale(1.45, 0.35, 0.85);
        for (let i = 0; i < 4; i++) {
          const fin = this.createOutlinedMesh(finGeo, lightMat, 0.14);
          orbiters.push(fin);
          group.add(fin);
        }
        sigil = addSigil(3.2, 3.75, 4);
        shadowSize = 6.5;
        baseY = 0.24;
        break;
      }

      case 'boss_maelstrom': {
        // Stellated Star-Octahedron Vortex + 3 Tilted Octahedral Diamond Frames + 6 Orbiting Octa-Needles
        const stellatedOuter = this.createOutlinedMesh(new THREE.OctahedronGeometry(1.85, 0), darkMat, 0.2);
        stellatedOuter.position.y = 2.85;
        stellatedOuter.rotation.y = Math.PI / 4;
        group.add(stellatedOuter);
        primary = this.createOutlinedMesh(new THREE.OctahedronGeometry(1.45, 0), accentMat, 0.16, false);
        primary.position.y = 2.85;
        group.add(primary);
        ringA = this.createOutlinedMesh(new THREE.TorusGeometry(2.35, 0.2, 4, 4), darkMat, 0.14, false);
        ringA.position.y = 2.85;
        group.add(ringA);
        ringB = this.createOutlinedMesh(new THREE.TorusGeometry(3.15, 0.17, 4, 4), lightMat, 0.13, false);
        ringB.position.y = 2.85;
        group.add(ringB);
        ringC = this.createOutlinedMesh(new THREE.TorusGeometry(3.85, 0.13, 4, 4), accentMat, 0.1, false);
        ringC.position.y = 2.85;
        group.add(ringC);
        const ndGeo = new THREE.OctahedronGeometry(0.45, 0);
        ndGeo.scale(0.55, 1.9, 0.55);
        for (let i = 0; i < 6; i++) {
          const nd = this.createOutlinedMesh(ndGeo, i % 2 === 0 ? lightMat : darkMat, 0.12);
          orbiters.push(nd);
          group.add(nd);
        }
        sigil = addSigil(3.0, 3.6, 8);
        shadowSize = 6.2;
        baseY = 0.45;
        break;
      }

      case 'boss_sovereign': {
        // Apex 4D Hyper-Octahedron + Dual Orthogonal Diamond Frames + 8 Octahedral Crown Satellites
        const outerPoly = this.createOutlinedMesh(new THREE.OctahedronGeometry(2.15, 0), darkMat, 0.24);
        outerPoly.position.y = 3.1;
        group.add(outerPoly);
        primary = this.createOutlinedMesh(new THREE.OctahedronGeometry(1.18, 0), accentMat, 0.16, false);
        primary.position.y = 3.1;
        group.add(primary);
        ringA = this.createOutlinedMesh(new THREE.TorusGeometry(2.95, 0.17, 4, 4), lightMat, 0.14, false);
        ringA.position.y = 3.1;
        group.add(ringA);
        ringB = this.createOutlinedMesh(new THREE.TorusGeometry(3.75, 0.14, 4, 4), accentMat, 0.12, false);
        ringB.position.y = 3.1;
        group.add(ringB);
        const crownBladeGeo = new THREE.OctahedronGeometry(0.55, 0);
        crownBladeGeo.scale(0.5, 2.0, 0.5);
        for (let i = 0; i < 8; i++) {
          const bl = this.createOutlinedMesh(crownBladeGeo, i % 2 === 0 ? lightMat : darkMat, 0.13);
          orbiters.push(bl);
          group.add(bl);
        }
        sigil = addSigil(3.3, 3.9, 8);
        shadowSize = 6.8;
        baseY = 0.5;
        break;
      }

      // ==================== FACTION 6: LES SABLIERS (TIME GUARDIANS) ====================
      case 'boss_chronos_sovereign': {
        // Colossal gilded bronze hourglass with radiant temporal-blue core crystal + dual counter-rotating clockwork rings + 8 sand-prism pillars
        const topCap = this.createOutlinedMesh(new THREE.CylinderGeometry(2.35, 2.35, 0.36, 12), lightMat, 0.22);
        topCap.position.y = 5.55;
        const botCap = this.createOutlinedMesh(new THREE.CylinderGeometry(2.35, 2.35, 0.36, 12), lightMat, 0.22);
        botCap.position.y = 0.75;
        const upperCone = this.createOutlinedMesh(new THREE.CylinderGeometry(1.92, 0.28, 2.25, 8), darkMat, 0.2);
        upperCone.position.y = 4.28;
        const lowerCone = this.createOutlinedMesh(new THREE.CylinderGeometry(0.28, 1.92, 2.25, 8), darkMat, 0.2);
        lowerCone.position.y = 2.02;
        group.add(topCap, botCap, upperCone, lowerCone);
        primary = this.createOutlinedMesh(new THREE.OctahedronGeometry(0.88, 0), accentMat, 0.14, false);
        primary.position.y = 3.15;
        group.add(primary);
        ringA = this.createOutlinedMesh(new THREE.TorusGeometry(3.05, 0.16, 6, 24), lightMat, 0.14, false);
        ringA.position.y = 3.15;
        group.add(ringA);
        ringB = this.createOutlinedMesh(new THREE.TorusGeometry(3.85, 0.12, 6, 24), accentMat, 0.12, false);
        ringB.position.y = 3.15;
        group.add(ringB);
        const prismGeo = new THREE.OctahedronGeometry(0.42, 0);
        prismGeo.scale(0.6, 1.9, 0.6);
        for (let i = 0; i < 8; i++) {
          const p = this.createOutlinedMesh(prismGeo, i % 2 === 0 ? lightMat : accentMat, 0.12);
          orbiters.push(p);
          group.add(p);
        }
        sigil = addSigil(3.4, 4.1, 12);
        shadowSize = 6.9;
        baseY = 0.42;
        break;
      }

      case 'boss_paradox_astrolabe': {
        // Triple-gimbal celestial astrolabe framing a twin-chamber temporal hourglass + 6 orbiting sundial needles
        primary = this.createOutlinedMesh(createHourglassEchoGeometry(), accentMat, 0.18, false);
        primary.scale.setScalar(1.38);
        primary.position.y = 3.05;
        group.add(primary);
        ringA = this.createOutlinedMesh(new THREE.TorusGeometry(2.65, 0.16, 6, 28), lightMat, 0.14, false);
        ringA.position.y = 3.05;
        group.add(ringA);
        ringB = this.createOutlinedMesh(new THREE.TorusGeometry(3.35, 0.14, 6, 28), darkMat, 0.14, false);
        ringB.position.y = 3.05;
        group.add(ringB);
        ringC = this.createOutlinedMesh(new THREE.TorusGeometry(4.05, 0.11, 6, 28), accentMat, 0.12, false);
        ringC.position.y = 3.05;
        group.add(ringC);
        const needleGeo = new THREE.ConeGeometry(0.32, 1.45, 4);
        for (let i = 0; i < 6; i++) {
          const n = this.createOutlinedMesh(needleGeo, i % 2 === 0 ? lightMat : accentMat, 0.12);
          orbiters.push(n);
          group.add(n);
        }
        sigil = addSigil(3.3, 4.0, 12);
        shadowSize = 6.6;
        baseY = 0.45;
        break;
      }

      // ==================== FACTION 5: PYLONS SANCTUARY ====================
      case 'boss_caryatid': {
        // Quad-Pylon Sanctuary: stepped pylon capstone + 4 stately tall obelisk pylons around glowing pillar core
        const canopy = this.createOutlinedMesh(new THREE.CylinderGeometry(2.4, 2.8, 0.85, 6), lightMat, 0.22);
        canopy.position.y = 4.75;
        ringA = canopy;
        group.add(canopy);
        const roof = this.createOutlinedMesh(new THREE.ConeGeometry(2.3, 1.55, 6), darkMat, 0.2);
        roof.position.y = 5.95;
        group.add(roof);
        primary = this.createOutlinedMesh(new THREE.CylinderGeometry(0.75, 0.95, 2.7, 6), accentMat, 0.16, false);
        primary.position.y = 2.6;
        group.add(primary);
        const colGeo = new THREE.CylinderGeometry(0.42, 0.62, 4.1, 6);
        for (let i = 0; i < 4; i++) {
          const col = this.createOutlinedMesh(colGeo, i % 2 === 0 ? lightMat : darkMat, 0.16);
          orbiters.push(col);
          group.add(col);
        }
        sigil = addSigil(3.0, 3.5, 6);
        shadowSize = 6.2;
        baseY = 0.22;
        break;
      }

      case 'boss_keystone': {
        // Monolithic Pylon Portal Arch framing a swinging pylon hammer pendulum
        const leftPier = this.createOutlinedMesh(new THREE.CylinderGeometry(0.58, 0.78, 4.8, 6), darkMat, 0.2);
        leftPier.position.set(-2.2, 2.4, 0);
        const rightPier = this.createOutlinedMesh(new THREE.CylinderGeometry(0.58, 0.78, 4.8, 6), darkMat, 0.2);
        rightPier.position.set(2.2, 2.4, 0);
        const archTop = this.createOutlinedMesh(new THREE.BoxGeometry(5.8, 1.05, 1.45), lightMat, 0.22);
        archTop.position.set(0, 5.1, 0);
        group.add(leftPier, rightPier, archTop);
        primary = new THREE.Group();
        primary.position.set(0, 4.65, 0);
        const rod = this.createOutlinedMesh(new THREE.CylinderGeometry(0.18, 0.18, 2.8, 6), lightMat, 0.1);
        rod.position.y = -1.4;
        const pylonHead = this.createOutlinedMesh(new THREE.CylinderGeometry(0.85, 0.35, 1.85, 4), accentMat, 0.16);
        pylonHead.position.y = -3.05;
        primary.add(rod, pylonHead);
        group.add(primary);
        sigil = addSigil(2.8, 3.3, 4);
        shadowSize = 5.8;
        baseY = 0.2;
        break;
      }

      case 'boss_architrave':
      default: {
        // Hypostyle Lintel Lattice: hovering lintel + vertical glowing energy pylon core + 4 tall mini-pylons
        const lintel = this.createOutlinedMesh(new THREE.BoxGeometry(6.2, 1.25, 1.85), darkMat, 0.24);
        lintel.position.y = 4.35;
        ringA = lintel;
        group.add(lintel);
        primary = this.createOutlinedMesh(new THREE.CylinderGeometry(0.65, 0.85, 2.75, 4), accentMat, 0.16, false);
        primary.position.y = 2.05;
        group.add(primary);
        const pylonGeo = new THREE.CylinderGeometry(0.36, 0.55, 3.35, 4);
        for (let i = 0; i < 4; i++) {
          const cb = this.createOutlinedMesh(pylonGeo, lightMat, 0.15);
          orbiters.push(cb);
          group.add(cb);
        }
        sigil = addSigil(3.1, 3.65, 4);
        shadowSize = 6.2;
        baseY = 0.35;
        break;
      }
    }

    this.scene.add(group);
    return {
      kind,
      group,
      primary,
      ringA,
      ringB,
      ringC,
      orbiters,
      sigil,
      outerSigil,
      auraBeam,
      auraMat,
      sigilMat,
      accentLight,
      accentHex: pal.accent,
      shadowSize,
      baseY,
      assignedId: -1,
    };
  }

  private animateBossRig(
    rig: BossRigInstance,
    t: number,
    phaseOffset: number
  ): void {
    const tt = t + phaseOffset;
    rig.sigil.rotation.z = tt * 0.65;

    switch (rig.kind) {
      case 'boss_architect':
        rig.primary.rotation.set(tt * 1.4, tt * 2.2, 0);
        if (rig.ringA) rig.ringA.rotation.z = tt * 1.2;
        if (rig.ringB) {
          rig.ringB.rotation.y = -tt * 1.1;
          rig.ringB.rotation.z = tt * 0.8;
        }
        if (rig.ringC) rig.ringC.rotation.set(tt * 0.7, -tt * 1.8, 0);
        for (let p = 0; p < rig.orbiters.length; p++) {
          const ang = tt * 0.9 + (p / 4) * Math.PI * 2;
          rig.orbiters[p].position.set(Math.cos(ang) * 2.55, 1.9 + Math.sin(tt * 2.4 + p) * 0.3, Math.sin(ang) * 2.55);
          rig.orbiters[p].rotation.y = -ang;
        }
        break;

      case 'boss_seraph':
        rig.primary.rotation.set(tt * 1.6, tt * 2.6, 0);
        if (rig.ringA) rig.ringA.rotation.set(tt * 1.5, tt * 0.8, 0);
        if (rig.ringB) rig.ringB.rotation.set(-tt * 1.1, tt * 1.4, Math.PI * 0.25);
        if (rig.ringC) rig.ringC.rotation.set(Math.PI * 0.35, -tt * 1.7, tt * 0.9);
        for (let w = 0; w < rig.orbiters.length; w++) {
          const ang = tt * 1.15 + (w / 6) * Math.PI * 2;
          const rad = 3.0 + Math.sin(tt * 3.0 + w) * 0.35;
          rig.orbiters[w].position.set(Math.cos(ang) * rad, 2.85 + Math.cos(tt * 2.4 + w) * 0.45, Math.sin(ang) * rad);
          rig.orbiters[w].rotation.set(0.35, -ang + Math.PI * 0.5, Math.sin(tt * 2 + w) * 0.25);
        }
        break;

      case 'boss_leviathan':
        rig.primary.rotation.y = tt * 1.2;
        if (rig.ringA) {
          rig.ringA.rotation.set(Math.sin(tt * 1.1) * 0.25, -tt * 1.9, Math.cos(tt * 1.1) * 0.25);
          rig.ringA.position.y = 5.25 + Math.sin(tt * 2.6) * 0.22;
        }
        for (let sh = 0; sh < rig.orbiters.length; sh++) {
          const ang = -tt * 0.72 + (sh / 6) * Math.PI * 2;
          rig.orbiters[sh].position.set(Math.cos(ang) * 3.25, 2.05 + Math.sin(tt * 2.0 + sh * 1.1) * 0.18, Math.sin(ang) * 3.25);
          rig.orbiters[sh].rotation.y = -ang;
        }
        break;

      case 'boss_mirage':
        rig.primary.rotation.set(tt * 1.8, tt * 2.6, 0);
        if (rig.ringA) {
          rig.ringA.position.y = 4.9 + Math.sin(tt * 2.8) * 0.32;
          rig.ringA.rotation.y = -tt * 0.9;
        }
        for (let i = 0; i < rig.orbiters.length; i++) {
          const ang = tt * 1.45 + (i / 4) * Math.PI * 2;
          rig.orbiters[i].position.set(Math.cos(ang) * 2.35, 3.0 + Math.sin(tt * 3.2 + i) * 0.4, Math.sin(ang) * 2.35);
          rig.orbiters[i].rotation.y = -ang;
        }
        break;

      case 'boss_dunespire':
        rig.primary.rotation.y = tt * 2.4;
        if (rig.ringA) rig.ringA.rotation.y = -tt * 1.1;
        if (rig.ringB) rig.ringB.rotation.z = tt * 1.3;
        for (let i = 0; i < rig.orbiters.length; i++) {
          const ang = tt * 0.85 + (i / 4) * Math.PI * 2;
          rig.orbiters[i].position.set(Math.cos(ang) * 2.85, 2.5 + Math.sin(tt * 2.2 + i) * 0.35, Math.sin(ang) * 2.85);
          rig.orbiters[i].rotation.y = -ang;
        }
        break;

      case 'boss_sirocco':
        rig.primary.rotation.y = tt * 1.5;
        if (rig.ringA) rig.ringA.rotation.y = tt * 3.8;
        if (rig.ringB) rig.ringB.rotation.y = -tt * 4.2;
        if (rig.ringC) rig.ringC.rotation.z = tt * 1.8;
        break;

      case 'boss_caryatid':
        rig.primary.rotation.y = tt * 1.4;
        if (rig.ringA) rig.ringA.position.y = 4.75 + Math.sin(tt * 2.0) * 0.16;
        for (let i = 0; i < rig.orbiters.length; i++) {
          const ang = tt * 0.55 + (i / 4) * Math.PI * 2 + Math.PI / 4;
          rig.orbiters[i].position.set(Math.cos(ang) * 2.4, 2.25, Math.sin(ang) * 2.4);
          rig.orbiters[i].rotation.y = -ang;
        }
        break;

      case 'boss_keystone':
        rig.primary.rotation.z = Math.sin(tt * 2.4) * 0.65;
        rig.group.rotation.y = tt * 0.42;
        break;

      case 'boss_architrave':
        rig.primary.rotation.y = tt * 1.6;
        if (rig.ringA) rig.ringA.rotation.y = Math.sin(tt * 0.7) * 0.55;
        for (let i = 0; i < rig.orbiters.length; i++) {
          const ang = tt * 1.0 + (i / 4) * Math.PI * 2;
          rig.orbiters[i].position.set(Math.cos(ang) * 2.9, 2.15 + Math.cos(tt * 2.4 + i) * 0.32, Math.sin(ang) * 2.9);
          rig.orbiters[i].rotation.y = -ang;
        }
        break;

      case 'boss_eclipse':
        rig.primary.rotation.y = tt * 0.75;
        if (rig.ringA) rig.ringA.rotation.set(0.65, tt * 1.6, tt * 0.9);
        if (rig.ringB) rig.ringB.rotation.set(-0.55, -tt * 1.2, tt * 0.6);
        for (let i = 0; i < rig.orbiters.length; i++) {
          const ang = tt * 1.25 + (i / 4) * Math.PI * 2;
          rig.orbiters[i].position.set(Math.cos(ang) * 3.1, 2.85 + Math.sin(tt * 2.5 + i) * 0.35, Math.sin(ang) * 3.1);
          rig.orbiters[i].rotation.set(Math.PI / 2, -ang, tt * 1.4);
        }
        break;

      case 'boss_abyssal_bell':
        rig.primary.position.set(Math.sin(tt * 3.1) * 0.38, 1.75, Math.cos(tt * 3.1) * 0.38);
        rig.primary.rotation.set(Math.PI / 2, tt * 2.2, 0);
        if (rig.ringA) {
          const s1 = 0.9 + Math.sin(tt * 3.0) * 0.14;
          rig.ringA.scale.setScalar(s1);
        }
        if (rig.ringB) {
          const s2 = 0.9 + Math.cos(tt * 3.0) * 0.14;
          rig.ringB.scale.setScalar(s2);
        }
        break;

      case 'boss_null_hydra':
        rig.primary.rotation.set(tt * 1.5, tt * 1.8, 0);
        if (rig.ringA) rig.ringA.rotation.z = tt * 1.1;
        for (let i = 0; i < rig.orbiters.length; i++) {
          const ang = tt * 1.35 + (i / 3) * Math.PI * 2;
          rig.orbiters[i].position.set(Math.cos(ang) * 2.75, 2.65 + Math.sin(tt * 2.8 + i * 2) * 0.35, Math.sin(ang) * 2.75);
          rig.orbiters[i].rotation.set(tt * 1.6, -ang, tt * 1.2);
        }
        break;

      case 'boss_bridgebreaker':
        rig.primary.rotation.y = tt * 1.9;
        rig.group.rotation.y = Math.sin(tt * 0.65) * 0.35;
        for (let i = 0; i < rig.orbiters.length; i++) {
          const side = i < 2 ? -1 : 1;
          const zOff = i % 2 === 0 ? -1.35 : 1.35;
          rig.orbiters[i].position.set(side * 3.35, 2.6 + Math.sin(tt * 3.0 + i) * 0.22, zOff);
          rig.orbiters[i].rotation.z = side * (0.25 + Math.sin(tt * 2.5 + i) * 0.18);
        }
        break;

      case 'boss_maelstrom':
        rig.primary.rotation.set(tt * 2.4, tt * 3.1, 0);
        if (rig.ringA) rig.ringA.rotation.set(tt * 2.0, tt * 1.2, 0);
        if (rig.ringB) rig.ringB.rotation.set(-tt * 1.4, tt * 2.2, 0.7);
        if (rig.ringC) rig.ringC.rotation.set(0.8, -tt * 1.8, tt * 1.6);
        for (let i = 0; i < rig.orbiters.length; i++) {
          const ang = tt * 2.1 + (i / 6) * Math.PI * 2;
          rig.orbiters[i].position.set(Math.cos(ang) * 3.25, 2.85 + Math.sin(tt * 3.5 + i) * 0.55, Math.sin(ang) * 3.25);
          rig.orbiters[i].rotation.set(tt * 2.0, -ang, 0);
        }
        break;

      case 'boss_chronos_sovereign':
        rig.primary.rotation.set(0, tt * 2.2, tt * 0.6);
        if (rig.ringA) rig.ringA.rotation.set(Math.PI * 0.5 + Math.sin(tt * 0.9) * 0.22, tt * 0.75, 0);
        if (rig.ringB) rig.ringB.rotation.set(0.35, -tt * 1.15, Math.PI * 0.5);
        for (let i = 0; i < rig.orbiters.length; i++) {
          const ang = tt * 0.95 + (i / 8) * Math.PI * 2;
          const rad = 3.35 + Math.sin(tt * 2.0 + i) * 0.28;
          rig.orbiters[i].position.set(Math.cos(ang) * rad, 3.15 + Math.sin(tt * 2.6 + i * 0.8) * 0.55, Math.sin(ang) * rad);
          rig.orbiters[i].rotation.set(0, -ang, 0);
        }
        break;

      case 'boss_paradox_astrolabe':
        rig.primary.rotation.set(0, -tt * 1.9, 0);
        if (rig.ringA) rig.ringA.rotation.set(tt * 1.15, tt * 0.75, 0.35);
        if (rig.ringB) rig.ringB.rotation.set(-tt * 0.85, tt * 1.35, -0.55);
        if (rig.ringC) rig.ringC.rotation.set(0.65, -tt * 1.1, tt * 0.95);
        for (let i = 0; i < rig.orbiters.length; i++) {
          const ang = -tt * 1.45 + (i / 6) * Math.PI * 2;
          rig.orbiters[i].position.set(Math.cos(ang) * 3.5, 3.05 + Math.cos(tt * 3.0 + i) * 0.45, Math.sin(ang) * 3.5);
          rig.orbiters[i].rotation.set(0, -ang, Math.PI * 0.5);
        }
        break;

      case 'boss_sovereign':
      default:
        rig.primary.rotation.set(tt * 1.8, tt * 2.5, tt * 1.1);
        if (rig.ringA) rig.ringA.rotation.set(tt * 1.3, tt * 0.9, 0.4);
        if (rig.ringB) rig.ringB.rotation.set(-tt * 0.9, -tt * 1.5, 0.9);
        for (let i = 0; i < rig.orbiters.length; i++) {
          const ang = tt * 1.2 + (i / 8) * Math.PI * 2;
          const rad = 3.45 + Math.sin(tt * 2.4 + i) * 0.35;
          rig.orbiters[i].position.set(Math.cos(ang) * rad, 3.1 + Math.cos(tt * 2.2 + i * 0.9) * 0.45, Math.sin(ang) * rad);
          rig.orbiters[i].rotation.set(0.28, -ang, Math.sin(tt * 1.8 + i) * 0.25);
        }
        break;
    }
  }

  private updateMirrorCloneTesseract(
    cx: number,
    cz: number,
    timeSec: number,
    heading: number,
    tier: PlayerFormTier,
    playerScale: number
  ): void {
    this.cloneGroup.visible = true;
    this.cloneGroup.position.set(cx, 0, cz);
    this.cloneGroup.scale.setScalar(playerScale);
    this.cloneShadowMesh.rotation.y = -timeSec * 0.45;

    const aXW = timeSec * (0.75 + tier * 0.14) + 0.9;
    const aZW = timeSec * (0.52 + tier * 0.1) + 0.6;
    const aXY = heading * 0.35 + timeSec * 0.32;

    const cXW = Math.cos(aXW);
    const sXW = Math.sin(aXW);
    const cZW = Math.cos(aZW);
    const sZW = Math.sin(aZW);
    const cXY = Math.cos(aXY);
    const sXY = Math.sin(aXY);

    const d4 = 2.75;
    const baseScale = tier === 4 ? 0.72 : tier === 3 ? 0.68 : tier === 2 ? 0.65 : 0.62;
    const centerY = 1.58 + Math.sin(timeSec * 3.8) * 0.08;

    for (let i = 0; i < 16; i++) {
      const v = TESSERACT_VERTS_4D[i];
      let x = v[0];
      let y = v[1];
      let z = v[2];
      let w = v[3];

      const x1 = x * cXW - w * sXW;
      const w1 = x * sXW + w * cXW;
      x = x1;
      w = w1;

      const z1 = z * cZW - w * sZW;
      const w2 = z * sZW + w * cZW;
      z = z1;
      w = w2;

      const x2 = x * cXY - y * sXY;
      const y2 = x * sXY + y * cXY;
      x = x2;
      y = y2;

      const persp = (d4 / (d4 - w * 0.85)) * baseScale;
      this.cloneProjected4D[i].set(x * persp, centerY + y * persp * 0.92, z * persp);
    }

    const edgeThickness = tier >= 3 ? 0.114 : 0.098;
    for (let e = 0; e < 32; e++) {
      const [ia, ib] = TESSERACT_EDGES[e];
      const va = this.cloneProjected4D[ia];
      const vb = this.cloneProjected4D[ib];

      _pos.addVectors(va, vb).multiplyScalar(0.5);
      _dir.subVectors(vb, va);
      const len = _dir.length() || 0.01;
      _dir.divideScalar(len);
      _quat.setFromUnitVectors(_up, _dir);

      _scale.set(edgeThickness, len + edgeThickness * 0.45, edgeThickness);
      _mat4.compose(_pos, _quat, _scale);
      this.cloneEdgeInst.setMatrixAt(e, _mat4);

      _scale.set(edgeThickness * 0.34, len + edgeThickness * 0.08, edgeThickness * 0.34);
      _mat4.compose(_pos, _quat, _scale);
      this.cloneInnerEdgeInst.setMatrixAt(e, _mat4);
    }
    this.cloneEdgeInst.count = 32;
    this.cloneEdgeInst.instanceMatrix.needsUpdate = true;
    this.cloneInnerEdgeInst.count = 32;
    this.cloneInnerEdgeInst.instanceMatrix.needsUpdate = true;

    const jointSize = edgeThickness * 1.16;
    _quat.identity();
    _scale.setScalar(jointSize);
    for (let i = 0; i < 16; i++) {
      _mat4.compose(this.cloneProjected4D[i], _quat, _scale);
      this.cloneJointInst.setMatrixAt(i, _mat4);
    }
    this.cloneJointInst.count = 16;
    this.cloneJointInst.instanceMatrix.needsUpdate = true;
  }

  private updateHollowTesseract(
    px: number,
    pz: number,
    timeSec: number,
    heading: number,
    tier: PlayerFormTier,
    hitFlashing = false,
    playerScale = 1,
    colorId: TesseractColorId = 'obsidian',
    materialId: TesseractMaterialId = 'matte_clay',
    energyColorId: EnergyColorId = 'prism_classic',
    enableXray = false,
    agonyRatio = 0,
    spasmIntensity = 0,
    dt = 0.016,
    enchantEnabled = false,
    enchantColorId: EnchantmentColorId = 'arcane_violet',
    shieldReady = false,
    shieldHitTimer = 0,
    shieldReloadFlashTimer = 0,
    agonyGhost = false
  ): void {
    const colorDef = getTesseractColorDef(colorId);
    const matDef = getTesseractMaterialDef(materialId);
    const eColor = getEnergyColorDef(energyColorId);
    const enchDef = getEnchantmentColorDef(enchantColorId);

    // Health-proportional rotation acceleration & vibration + intense 0 HP hyperdimensional spasm
    const rotMult = 1 + agonyRatio * 2.4 + spasmIntensity * 14.0;
    this.tesseractPhase += Math.max(0.001, dt) * rotMult;
    const tRot = this.tesseractPhase;

    const vibAmp =
      spasmIntensity > 0
        ? 0.14 + spasmIntensity * 0.36
        : agonyRatio * agonyRatio * 0.13;
    const vibFreq = spasmIntensity > 0 ? 68 : 26 + agonyRatio * 28;
    const vibX = vibAmp > 0.001 ? Math.sin(timeSec * vibFreq * 1.13) * vibAmp : 0;
    const vibY = vibAmp > 0.001 ? Math.cos(timeSec * vibFreq * 1.47) * vibAmp * 0.7 : 0;
    const vibZ = vibAmp > 0.001 ? Math.sin(timeSec * vibFreq * 0.91 + 1.4) * vibAmp : 0;

    this.tesseractGroup.position.set(px + vibX, vibY, pz + vibZ);
    this.tesseractGroup.rotation.set(0, 0, 0);
    const spasmPulse = spasmIntensity > 0 ? 1 + Math.sin(timeSec * 52) * 0.14 * spasmIntensity : 1;
    this.tesseractGroup.scale.setScalar(playerScale * spasmPulse);
    this.tesseractShadowMesh.visible = true;
    this.tesseractShadowMesh.rotation.y = tRot * 0.4;

    const spasmWhite = spasmIntensity > 0.25 && Math.sin(timeSec * 46) > 0;
    this.tesseractEdgeMat.color.setHex(hitFlashing || spasmWhite ? 0xffffff : colorDef.hex);
    if (this.bootStage >= 2) {
      this.scytheOutlineMat.color.setHex(colorDef.hex);
      this.scytheSlashMat.uniforms.uSlashColor.value.setHex(colorDef.hex);
    }
    this.tesseractEdgeMat.metalness = matDef.metalness;
    this.tesseractEdgeMat.roughness = matDef.roughness;
    const matOpacity = agonyGhost ? 0.34 : matDef.opacity;
    const wantTransparent = agonyGhost || matDef.transparent;
    this.tesseractEdgeMat.opacity = matOpacity;
    this.tesseractEdgeMat.clearcoat = matDef.clearcoat ?? 0;
    this.tesseractEdgeMat.clearcoatRoughness = matDef.clearcoatRoughness ?? 0.2;
    this.tesseractEdgeMat.iridescence = matDef.iridescence ?? 0;
    this.tesseractEdgeMat.iridescenceIOR = matDef.iridescenceIOR ?? 1.3;
    this.tesseractEdgeMat.sheen = matDef.sheen ?? 0;
    this.tesseractEdgeMat.sheenRoughness = matDef.sheenRoughness ?? 0.5;
    this.tesseractEdgeMat.sheenColor.setHex(colorDef.hex).lerp(_color.setHex(0xffffff), 0.45);
    this.tesseractEdgeMat.emissive.setHex(hitFlashing || spasmWhite ? 0xffffff : colorDef.hex);
    this.tesseractEdgeMat.emissiveIntensity =
      hitFlashing || spasmWhite ? 0.65 : this.activeFloorLuminance < 0.35 ? 0.42 : 0.2;
    if (this.tesseractEdgeMat.transparent !== wantTransparent) {
      this.tesseractEdgeMat.transparent = wantTransparent;
      this.tesseractEdgeMat.needsUpdate = true;
    }

    this.tesseractEnchantUniforms.uEnchantActive.value = enchantEnabled ? 1.0 : 0.0;
    this.tesseractEnchantUniforms.uEnchantTime.value = timeSec;
    this.tesseractEnchantUniforms.uEnchantColor.value.setHex(enchDef.hex);
    this.tesseractEnchantUniforms.uEnchantRainbow.value = enchDef.isRainbow ? 1.0 : 0.0;
    this.tesseractEnchantUniforms.uEnchantIsBiColor.value = enchDef.isBiColor ? 1.0 : 0.0;
    if (enchDef.secondaryHex) {
      this.tesseractEnchantUniforms.uEnchantSecondaryColor.value.setHex(enchDef.secondaryHex);
    }
    this.tesseractEnchantUniforms.uEnchantPattern.value = enchDef.patternId ?? 0;

    if (hitFlashing) {
      this.tesseractInnerMat.color.setHex(0x111115);
    } else if (spasmIntensity > 0.15) {
      this.tesseractInnerMat.color.setHex(0xffffff);
    } else if (energyColorId === 'prism_classic') {
      this.tesseractInnerMat.color.setHex(0xffffff);
    } else {
      _color.setHex(eColor.hex);
      const pulse = 0.88 + Math.sin(timeSec * 4.0) * 0.12;
      this.tesseractInnerMat.color.copy(_color).multiplyScalar(pulse);
    }
    const isPrismEnergy = energyColorId === 'prism_classic';
    const xrayPrimaryHex = isPrismEnergy ? 0x38bdf8 : eColor.palette.primaryHex;
    const xraySecondaryHex = isPrismEnergy ? 0xffffff : eColor.palette.glowHex;
    this.tesseractXrayMat.uniforms.uTime.value = timeSec;
    this.tesseractXrayMat.uniforms.uColor.value.setHex(xrayPrimaryHex);
    this.tesseractXrayMat.uniforms.uSecondaryColor.value.setHex(xraySecondaryHex);
    this.tesseractXrayMat.uniforms.uPrism.value = isPrismEnergy ? 1.0 : 0.0;
    this.tesseractXrayHaloMat.uniforms.uTime.value = timeSec;
    this.tesseractXrayHaloMat.uniforms.uColor.value.setHex(xrayPrimaryHex);
    this.tesseractXrayHaloMat.uniforms.uSecondaryColor.value.setHex(xraySecondaryHex);
    this.tesseractXrayHaloMat.uniforms.uPrism.value = isPrismEnergy ? 1.0 : 0.0;

    if (!this.tesseractHeadingInit) {
      this.smoothTesseractHeading = heading;
      this.tesseractHeadingInit = true;
    } else {
      let dH = heading - this.smoothTesseractHeading;
      while (dH > Math.PI) dH -= Math.PI * 2;
      while (dH < -Math.PI) dH += Math.PI * 2;
      this.smoothTesseractHeading += dH * (1 - Math.exp(-12 * Math.max(0.001, dt)));
    }

    const aXW = tRot * (0.75 + tier * 0.14);
    const aZW = tRot * (0.52 + tier * 0.1);
    const aXY = this.smoothTesseractHeading * 0.35 + tRot * 0.32;

    const cXW = Math.cos(aXW);
    const sXW = Math.sin(aXW);
    const cZW = Math.cos(aZW);
    const sZW = Math.sin(aZW);
    const cXY = Math.cos(aXY);
    const sXY = Math.sin(aXY);

    const d4 = 2.75;
    const baseScale = tier === 4 ? 0.72 : tier === 3 ? 0.68 : tier === 2 ? 0.65 : 0.62;
    const centerY = 1.60;

    for (let i = 0; i < 16; i++) {
      const v = TESSERACT_VERTS_4D[i];
      let x = v[0];
      let y = v[1];
      let z = v[2];
      let w = v[3];

      const x1 = x * cXW - w * sXW;
      const w1 = x * sXW + w * cXW;
      x = x1;
      w = w1;

      const z1 = z * cZW - w * sZW;
      const w2 = z * sZW + w * cZW;
      z = z1;
      w = w2;

      const x2 = x * cXY - y * sXY;
      const y2 = x * sXY + y * cXY;
      x = x2;
      y = y2;

      const persp = (d4 / (d4 - w * 0.85)) * baseScale;
      this.projected4D[i].set(x * persp, centerY + y * persp * 0.92, z * persp);
    }

    const edgeThickness = tier >= 3 ? 0.118 : 0.102;

    for (let e = 0; e < 32; e++) {
      const [ia, ib] = TESSERACT_EDGES[e];
      const va = this.projected4D[ia];
      const vb = this.projected4D[ib];

      _pos.addVectors(va, vb).multiplyScalar(0.5);
      _dir.subVectors(vb, va);
      const len = _dir.length() || 0.01;
      _dir.divideScalar(len);
      _quat.setFromUnitVectors(_up, _dir);

      _scale.set(edgeThickness, len + edgeThickness * 0.45, edgeThickness);
      _mat4.compose(_pos, _quat, _scale);
      this.tesseractEdgeInst.setMatrixAt(e, _mat4);
      if (enableXray) {
        // Energy-colored X-ray silhouette lines (~82% thickness) rendered strictly on occluding columns
        const xrayT = edgeThickness * 0.82;
        _scale.set(xrayT, len + xrayT * 0.36, xrayT);
        _mat4.compose(_pos, _quat, _scale);
        this.tesseractXrayInst.setMatrixAt(e, _mat4);
      }
      if (enchantEnabled) {
        _scale.set(edgeThickness * 1.36, len + edgeThickness * 0.65, edgeThickness * 1.36);
        _mat4.compose(_pos, _quat, _scale);
        this.tesseractEnchantAuraInst.setMatrixAt(e, _mat4);
      }

      _scale.set(edgeThickness * 0.34, len + edgeThickness * 0.08, edgeThickness * 0.34);
      _mat4.compose(_pos, _quat, _scale);
      this.tesseractInnerEdgeInst.setMatrixAt(e, _mat4);
    }
    this.tesseractEdgeInst.count = 32;
    this.tesseractEdgeInst.instanceMatrix.needsUpdate = true;
    this.tesseractInnerEdgeInst.count = 32;
    this.tesseractInnerEdgeInst.instanceMatrix.needsUpdate = true;

    if (enchantEnabled) {
      this.tesseractEnchantAuraInst.count = 32;
      this.tesseractEnchantAuraInst.instanceMatrix.needsUpdate = true;
    } else {
      this.tesseractEnchantAuraInst.count = 0;
    }

    const jointSize = edgeThickness * 1.18;
    _quat.identity();
    for (let i = 0; i < 16; i++) {
      _scale.setScalar(jointSize);
      _mat4.compose(this.projected4D[i], _quat, _scale);
      this.tesseractJointInst.setMatrixAt(i, _mat4);
      if (enableXray) {
        _scale.setScalar(jointSize * 0.84);
        _mat4.compose(this.projected4D[i], _quat, _scale);
        this.tesseractXrayJointInst.setMatrixAt(i, _mat4);
      }
    }
    this.tesseractJointInst.count = 16;
    this.tesseractJointInst.instanceMatrix.needsUpdate = true;

    if (enableXray) {
      this.tesseractXrayInst.count = 32;
      this.tesseractXrayInst.instanceMatrix.needsUpdate = true;
      this.tesseractXrayJointInst.count = 16;
      this.tesseractXrayJointInst.instanceMatrix.needsUpdate = true;
      this.tesseractXrayHaloMesh.visible = true;
    } else {
      this.tesseractXrayInst.count = 0;
      this.tesseractXrayJointInst.count = 0;
      this.tesseractXrayHaloMesh.visible = false;
    }

    // 3D Reactive Aegis Second Skin (concentrically hugs the Tesseract; white 15% waiting, 60% thicker hit pulse, 1s neon flicker on reload completion)
    const isReloadFlashing = shieldReady && shieldReloadFlashTimer > 0 && shieldHitTimer <= 0;
    let neonVisible = true;
    let neonBoost = 0;
    if (isReloadFlashing) {
      const t = 1.0 - Math.max(0, Math.min(1, shieldReloadFlashTimer));
      neonVisible =
        (t >= 0.0 && t < 0.07) ||
        (t >= 0.15 && t < 0.22) ||
        (t >= 0.31 && t < 0.40) ||
        (t >= 0.47 && t < 0.62) ||
        (t >= 0.68 && t < 0.76) ||
        t >= 0.81;
      neonBoost = t < 0.81 ? 0.40 : Math.max(0, 1 - (t - 0.81) / 0.19) * 0.28;
    }

    if ((shieldReady || shieldHitTimer > 0) && neonVisible) {
      const hitRatio = Math.max(0, Math.min(1, shieldHitTimer / 0.55));
      const hitPulse = Math.sin(hitRatio * Math.PI);
      const aegisExpansion = 1.18 + hitPulse * 0.16;
      const aegisOpacity = Math.min(0.65, 0.15 + hitPulse * 0.45 + neonBoost);
      const thicknessMult = 1.76 + hitPulse * 0.85 + neonBoost * 0.45;
      this.shieldAegisMat.opacity = aegisOpacity;
      this.shieldAegisMat.emissiveIntensity = 0.28 + hitPulse * 1.65 + neonBoost * 2.4;
      this.shieldAegisMat.color.setHex(0xffffff);
      this.shieldAegisMat.emissive.setHex(0xffffff);

      for (let e = 0; e < 32; e++) {
        const [ia, ib] = TESSERACT_EDGES[e];
        const va = this.projected4D[ia];
        const vb = this.projected4D[ib];

        _pos.addVectors(va, vb).multiplyScalar(0.5);
        _pos.y -= centerY;
        _pos.multiplyScalar(aegisExpansion);
        _pos.y += centerY;

        _dir.subVectors(vb, va);
        const rawLen = _dir.length() || 0.01;
        const len = rawLen * aegisExpansion;
        _dir.divideScalar(rawLen);
        _quat.setFromUnitVectors(_up, _dir);

        _scale.set(edgeThickness * thicknessMult, len + edgeThickness * 0.45, edgeThickness * thicknessMult);
        _mat4.compose(_pos, _quat, _scale);
        this.shieldAegisInst.setMatrixAt(e, _mat4);
      }
      this.shieldAegisInst.count = 32;
      this.shieldAegisInst.instanceMatrix.needsUpdate = true;

      for (let j = 0; j < 16; j++) {
        const v = this.projected4D[j];
        _pos.copy(v);
        _pos.y -= centerY;
        _pos.multiplyScalar(aegisExpansion);
        _pos.y += centerY;
        _quat.identity();
        _scale.setScalar(edgeThickness * thicknessMult * 1.24);
        _mat4.compose(_pos, _quat, _scale);
        this.shieldAegisJointInst.setMatrixAt(j, _mat4);
      }
      this.shieldAegisJointInst.count = 16;
      this.shieldAegisJointInst.instanceMatrix.needsUpdate = true;
    } else {
      this.shieldAegisInst.count = 0;
      this.shieldAegisJointInst.count = 0;
    }
  }

  private syncTesseractPlayerLightLevels(): void {
    const hasTint = this.tesseractLightHaloMat
      ? this.tesseractLightHaloMat.uniforms.uHasTint.value > 0.5
      : (this.lastEnergyColorArgs?.energyColorId ?? 'prism_classic') !== 'prism_classic';
    const isDarkArena =
      this.currentArenaId === 'hourglass_sanctum' || this.currentArenaId === 'abyss';
    if (this.tesseractEnergyLight) {
      const baseIntensity = hasTint ? 0.72 : 0.52;
      this.tesseractEnergyLight.intensity = isDarkArena ? baseIntensity * 1.8 : baseIntensity;
    }
    if (this.tesseractLightHaloMat) {
      this.tesseractLightHaloMat.uniforms.uStrength.value = isDarkArena
        ? hasTint
          ? 0.30
          : 0.24
        : hasTint
          ? 0.14
          : 0.09;
    }
  }

  private applyEnergyColor(
    energyColorId: EnergyColorId,
    tesseractColorId?: TesseractColorId,
    enchantColorId?: EnchantmentColorId,
    enchantEnabled?: boolean
  ): void {
    const cacheKey = `${energyColorId}|${tesseractColorId ?? ''}|${enchantColorId ?? ''}|${enchantEnabled ? 1 : 0}|${this.bootStage >= 3 ? 3 : 0}`;
    if (cacheKey === this.lastEnergyColorKey) return;
    this.lastEnergyColorKey = cacheKey;
    this.lastEnergyColorArgs = {
      energyColorId,
      tesseractColorId,
      enchantColorId,
      enchantEnabled,
    };
    const def = getEnergyColorDef(energyColorId);
    const hasTint = energyColorId === 'prism_classic' ? 0.0 : 1.0;
    const tessDef = tesseractColorId ? getTesseractColorDef(tesseractColorId) : undefined;
    const enchDef = (enchantEnabled && enchantColorId) ? getEnchantmentColorDef(enchantColorId) : undefined;

    // Harmonic multi-tone palette (zero per-frame heap allocations)
    const primaryCol = _energyPrimaryTmp.setHex(def.palette.primaryHex);
    const secondaryCol = _energySecondaryTmp.setHex(def.palette.secondaryHex);
    if (tessDef) {
      secondaryCol.lerp(_energyTintTmp.setHex(tessDef.hex), 0.22);
    }
    const glowCol = _energyGlowTmp.setHex(enchDef ? enchDef.hex : def.palette.glowHex);

    _color.copy(primaryCol);
    this.trailGroundMat.uniforms.uEnergyColor.value.copy(_color);
    this.trailGroundMat.uniforms.uHasTint.value = hasTint;
    weaponChromaticUniforms.uEnergyColor.value.copy(_color);
    weaponChromaticUniforms.uHasTint.value = hasTint;
    if (this.tesseractEnergyLight) {
      this.tesseractEnergyLight.color.copy(
        hasTint > 0.5 ? primaryCol : _energyNeutralLight
      );
    }
    if (this.tesseractLightHaloMat) {
      this.tesseractLightHaloMat.uniforms.uColor.value.copy(
        hasTint > 0.5 ? primaryCol : _energyNeutralLight
      );
      this.tesseractLightHaloMat.uniforms.uHasTint.value = hasTint;
    }
    this.syncTesseractPlayerLightLevels();

    if (this.bootStage < 3) return;

    this.beamShaderMat.uniforms.uEnergyColor.value.copy(_color);
    this.beamShaderMat.uniforms.uHasTint.value = hasTint;
    this.lanceTrailMat.uniforms.uEnergyColor.value.copy(_color);
    this.lanceTrailMat.uniforms.uHasTint.value = hasTint;
    this.cubeTrailMat.uniforms.uEnergyColor.value.copy(_color);
    this.cubeTrailMat.uniforms.uHasTint.value = hasTint;
    this.scytheGhostMat.uniforms.uEnergyColor.value.copy(_color);
    this.scytheGhostMat.uniforms.uHasTint.value = hasTint;
    this.whipSlashMat.uniforms.uEnergyColor.value.copy(_color);
    this.whipSlashMat.uniforms.uHasTint.value = hasTint;
    this.whipScarGroundMat.uniforms.uEnergyColor.value.copy(_color);
    this.whipScarGroundMat.uniforms.uHasTint.value = hasTint;
    this.whipScarLightMat.uniforms.uEnergyColor.value.copy(_color);
    this.whipScarLightMat.uniforms.uHasTint.value = hasTint;
    this.pendulumBreachGroundMat.uniforms.uEnergyColor.value.copy(_color);
    this.pendulumBreachGroundMat.uniforms.uHasTint.value = hasTint;
    this.pendulumBreachSlashMat.uniforms.uEnergyColor.value.copy(_color);
    this.trailCurtainMat.uniforms.uEnergyColor.value.copy(_color);
    this.trailCurtainMat.uniforms.uHasTint.value = hasTint;
    this.monolithCrackMat.uniforms.uEnergyColor.value.copy(_color);
    this.monolithCrackMat.uniforms.uHasTint.value = hasTint;
    this.luminousOrbMat.uniforms.uEnergyColor.value.copy(_color);
    this.luminousOrbMat.uniforms.uHasTint.value = hasTint;
    this.vortexRingMat.uniforms.uEnergyColor.value.copy(_color);
    this.vortexRingMat.uniforms.uHasTint.value = hasTint;
    this.ringShaderMat.uniforms.uEnergyColor.value.copy(_color);
    this.ringShaderMat.uniforms.uHasTint.value = hasTint;
    this.sphereWaveShaderMat.uniforms.uEnergyColor.value.copy(_color);
    this.sphereWaveShaderMat.uniforms.uHasTint.value = hasTint;
    this.arcShaderMat.uniforms.uEnergyColor.value.copy(_color);
    this.arcShaderMat.uniforms.uHasTint.value = hasTint;
    this.flareShaderMat.uniforms.uEnergyColor.value.copy(_color);
    this.flareShaderMat.uniforms.uHasTint.value = hasTint;
    this.guillotineFrameMat.uniforms.uEnergyColor.value.copy(_color);
    this.guillotineFrameMat.uniforms.uHasTint.value = hasTint;
    this.resonanceHaloMat.uniforms.uEnergyColor.value.copy(_color);
    this.resonanceHaloMat.uniforms.uHasTint.value = hasTint;
    this.minkowskiOuterMat.uniforms.uEnergyColor.value.copy(_color);
    this.minkowskiOuterMat.uniforms.uHasTint.value = hasTint;
    this.prismBifrostMat.uniforms.uEnergyColor.value.copy(_color);
    this.prismBifrostMat.uniforms.uHasTint.value = hasTint;
    this.prismGuideMat.uniforms.uEnergyColor.value.copy(_color);
    this.prismGuideMat.uniforms.uHasTint.value = hasTint;
    this.prismScorchMat.uniforms.uEnergyColor.value.copy(_color);
    this.prismScorchMat.uniforms.uHasTint.value = hasTint;
    this.kaleideodVisuals?.setEnergyColor(_color, hasTint);
    this.barrier3dVisuals?.setEnergyColor(_color, hasTint);

    if (energyColorId === 'prism_classic') {
      this.playerLanceMat.color.setHex(0xffffff);
      this.playerScytheMat.color.setHex(0xeef8ff);
      this.playerScytheMat.emissive.copy(glowCol);
      this.playerScytheMat.emissiveIntensity = 0.35;
      this.scytheSlashMat.uniforms.uAccentColor.value.setHex(0xe0f2fe);
      this.playerDiscMat.color.setHex(0xe4e4e7);
      this.starBoomerangMat.color.setHex(0xffffff);
      this.tesseractMineMat.color.setHex(0x7c3aed);
      this.tesseractMineMat.emissive.setHex(0x7c3aed);
      this.tesseractMineMat.emissiveIntensity = 0.28;
      this.playerOrbitMat.color.setHex(0xffffff);
      this.playerFamiliarMat.color.setHex(0xf4f4f2);
      this.playerFamiliarBoltMat.color.setHex(0xffffff);
      this.playerPylonMat.color.setHex(0x3f3f46);
      this.playerPylonOrbMat.color.setHex(0xffffff);
      this.playerPendulumMat.color.setHex(0xf4f4f5);
      this.pendulumChainMat.color.setHex(0x22242c);
      this.resonancePrismMat.color.setHex(0xffffff);
      this.guillotineArchMat.color.setHex(0x17181e);
      this.guillotineBladeMat.color.setHex(0xffffff);
      this.minkowskiInnerMat.color.setHex(0xffffff);
      this.shieldRingMat.color.setHex(0xffffff);
    } else {
      this.playerLanceMat.color.copy(secondaryCol).lerp(new THREE.Color(0xffffff), 0.35);
      this.playerScytheMat.color.copy(secondaryCol).lerp(new THREE.Color(0xffffff), 0.52);
      this.playerScytheMat.emissive.copy(glowCol);
      this.playerScytheMat.emissiveIntensity = 0.42;
      this.scytheSlashMat.uniforms.uAccentColor.value.copy(primaryCol).lerp(new THREE.Color(0xffffff), 0.35);
      this.playerDiscMat.color.copy(secondaryCol).lerp(new THREE.Color(0xd4d5d8), 0.35);
      this.starBoomerangMat.color.copy(primaryCol).lerp(new THREE.Color(0xffffff), 0.35);
      this.tesseractMineMat.color.copy(secondaryCol).lerp(_energyTintTmp.setHex(0x7c3aed), 0.55);
      this.tesseractMineMat.emissive.copy(this.tesseractMineMat.color);
      this.tesseractMineMat.emissiveIntensity = 0.28;
      this.playerOrbitMat.color.copy(primaryCol).lerp(new THREE.Color(0xffffff), 0.30);
      this.playerFamiliarMat.color.copy(secondaryCol).lerp(new THREE.Color(0xf4f4f2), 0.45);
      this.playerFamiliarBoltMat.color.copy(primaryCol);
      this.playerPylonMat.color.copy(secondaryCol).lerp(new THREE.Color(0x2c2e34), 0.55);
      this.playerPylonOrbMat.color.copy(primaryCol);
      this.playerPendulumMat.color.copy(secondaryCol).lerp(new THREE.Color(0xf4f4f5), 0.4);
      this.pendulumChainMat.color.copy(primaryCol).lerp(new THREE.Color(0x1b1d24), 0.78);
      this.resonancePrismMat.color.copy(primaryCol).lerp(new THREE.Color(0xffffff), 0.4);
      this.guillotineArchMat.color.copy(primaryCol).lerp(new THREE.Color(0x15161b), 0.86);
      this.guillotineBladeMat.color.copy(secondaryCol).lerp(new THREE.Color(0xffffff), 0.45);
      this.minkowskiInnerMat.color.setHex(0xffffff);
      this.shieldRingMat.color.copy(glowCol);
    }
  }

  private setSceneFogAndBg(bgHex: number, near: number, far: number): void {
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.setHex(bgHex);
    } else {
      this.scene.background = new THREE.Color(bgHex);
    }
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.setHex(bgHex);
      this.scene.fog.near = near;
      this.scene.fog.far = far;
    } else {
      this.scene.fog = new THREE.Fog(bgHex, near, far);
    }
  }

  public setMapStyle(styleId: MapStyleId): void {
    const next: MapStyleId = styleId || 'default';
    if (this.currentMapStyleId === next) return;
    this.currentMapStyleId = next;
    // Force full biome + style refresh immediately on live scene
    const biomeRef = this.lastAppliedBiomeRef;
    const arenaRef = this.currentArenaId;
    this.currentBiomeId = '';
    if (biomeRef) {
      this.applyBiome(biomeRef, arenaRef);
    }
  }

  public getMapStyle(): MapStyleId {
    return this.currentMapStyleId;
  }

  public setSeasonalDecorEnabled(enabled: boolean): void {
    const next = Boolean(enabled);
    if (this.seasonalDecorEnabled === next) return;
    this.seasonalDecorEnabled = next;
    this.mapStyleDecorLastCellKey = '';
    const biomeRef = this.lastAppliedBiomeRef;
    const arenaRef = this.currentArenaId;
    this.currentBiomeId = '';
    if (biomeRef) {
      this.applyBiome(biomeRef, arenaRef);
    }
  }

  applyBiome(biome: ClayBiome, arenaId: SpawnArenaId = 'base'): void {
    this.lastAppliedBiomeRef = biome;
    if (this.currentBiomeId === biome.id && this.currentArenaId === arenaId) return;
    this.currentBiomeId = biome.id;
    this.currentArenaId = arenaId;
    this.abyssLight.color.setHex(0xdbeafe);

    if (arenaId === 'abyss') {
      // Torus Arena: Luminous indigo-cobalt twilight sanctuary with legible concentric ring floor & annular props
      this.targetFogNear = 66;
      this.targetFogFar = 160;
      this.targetFogDensity = 0.18;
      this.setSceneFogAndBg(0x161c2c, this.targetFogNear, this.targetFogFar);
      this.hemiLight.color.setHex(0x8fa8ff);
      this.hemiLight.groundColor.setHex(0x111524);
      this.hemiLight.intensity = 0.56;
      this.keyLight.intensity = 0.88;
      this.abyssLight.intensity = 0;
      abyssLightUniforms.uAbyssMode.value = 0.24;
      this.floorMesh.visible = true;
      this.floorHoleUniforms.uHolesEnabled.value = 0;
      this.fogOverlayMesh.visible = true;
      this.fogOverlayMat.uniforms.uFogColor.value.setHex(0x1b2338);
      this.fogOverlayMat.uniforms.uNoiseScale.value = 0.055;
      this.fogOverlayMat.uniforms.uWindSpeed.value = 0.9;
      this.fogOverlayMat.uniforms.uDetail.value = 0.4;
      this.fogOverlayMat.uniforms.uMinAlpha.value = 0.0;
      this.fogOverlayMat.uniforms.uMaxAlpha.value = 0.45;
      this.baseFogBgHex = 0x161c2c;
      this.baseFogOverlayHex = 0x1b2338;
      this.baseHemiHex = 0x8fa8ff;
      this.baseHemiGroundHex = 0x111524;
      this.baseHemiIntensity = 0.56;
      this.baseKeyIntensity = 0.88;
    } else if (arenaId === 'fog_desert') {
      // Tetrahedron City: Warm sunlit sandstone dunes & drifting golden mist (kept crisp for combat legibility)
      abyssLightUniforms.uAbyssMode.value = 0.0;
      this.targetFogNear = 78;
      this.targetFogFar = 178;
      this.targetFogDensity = 0.42;
      this.setSceneFogAndBg(0xdfd1b4, this.targetFogNear, this.targetFogFar);
      this.hemiLight.color.setHex(0xfff5e0);
      this.hemiLight.groundColor.setHex(0x6e5d45);
      this.hemiLight.intensity = 0.9;
      this.keyLight.intensity = 1.54;
      this.abyssLight.intensity = 0;
      this.floorMesh.visible = true;
      this.floorHoleUniforms.uHolesEnabled.value = 0;
      this.fogOverlayMesh.visible = true;
      this.fogOverlayMat.uniforms.uFogColor.value.setHex(0xeadbc0);
      this.fogOverlayMat.uniforms.uNoiseScale.value = 0.025;
      this.fogOverlayMat.uniforms.uWindSpeed.value = 0.72;
      this.fogOverlayMat.uniforms.uDetail.value = 0.65;
      this.fogOverlayMat.uniforms.uMinAlpha.value = 0.10;
      this.fogOverlayMat.uniforms.uMaxAlpha.value = 0.68;
      this.baseFogBgHex = 0xdfd1b4;
      this.baseFogOverlayHex = 0xeadbc0;
      this.baseHemiHex = 0xfff5e0;
      this.baseHemiGroundHex = 0x6e5d45;
      this.baseHemiIntensity = 0.9;
      this.baseKeyIntensity = 1.54;
    } else if (arenaId === 'colossal_island') {
      abyssLightUniforms.uAbyssMode.value = 0.0;
      // Octahedron Citadel: Prismatic floor & lighting with procedural 3D void chasms
      this.targetFogNear = 78;
      this.targetFogFar = 172;
      this.targetFogDensity = 0.09;
      this.setSceneFogAndBg(biome.fogHex, this.targetFogNear, this.targetFogFar);
      this.hemiLight.color.setHex(0xe8fff6);
      this.hemiLight.groundColor.setHex(0x4b5c56);
      this.hemiLight.intensity = 0.88;
      this.keyLight.intensity = 1.58;
      this.abyssLight.intensity = 0;
      this.floorMesh.visible = true;
      this.floorHoleUniforms.uHolesEnabled.value = 1;
      this.fogOverlayMesh.visible = true;
      this.fogOverlayMat.uniforms.uFogColor.value.setHex(biome.fogHex);
      this.fogOverlayMat.uniforms.uNoiseScale.value = 0.055;
      this.fogOverlayMat.uniforms.uWindSpeed.value = 1.0;
      this.fogOverlayMat.uniforms.uDetail.value = 0.35;
      this.fogOverlayMat.uniforms.uMinAlpha.value = 0.0;
      this.fogOverlayMat.uniforms.uMaxAlpha.value = 0.54;
      this.baseFogBgHex = biome.fogHex;
      this.baseFogOverlayHex = biome.fogHex;
      this.baseHemiHex = 0xe8fff6;
      this.baseHemiGroundHex = 0x4b5c56;
      this.baseHemiIntensity = 0.88;
      this.baseKeyIntensity = 1.58;
    } else if (arenaId === 'columns_zone') {
      abyssLightUniforms.uAbyssMode.value = 0.0;
      // The Pylons: Monumental slate fortress with imposing towering monoliths
      this.targetFogNear = 74;
      this.targetFogFar = 166;
      this.targetFogDensity = 0.11;
      this.setSceneFogAndBg(biome.fogHex, this.targetFogNear, this.targetFogFar);
      this.hemiLight.color.setHex(0xf4f6fa);
      this.hemiLight.groundColor.setHex(0x474a54);
      this.hemiLight.intensity = 0.84;
      this.keyLight.intensity = 1.52;
      this.abyssLight.intensity = 0;
      this.floorMesh.visible = true;
      this.floorHoleUniforms.uHolesEnabled.value = 0;
      this.fogOverlayMesh.visible = true;
      this.fogOverlayMat.uniforms.uFogColor.value.setHex(biome.fogHex);
      this.fogOverlayMat.uniforms.uNoiseScale.value = 0.055;
      this.fogOverlayMat.uniforms.uWindSpeed.value = 1.0;
      this.fogOverlayMat.uniforms.uDetail.value = 0.35;
      this.fogOverlayMat.uniforms.uMinAlpha.value = 0.0;
      this.fogOverlayMat.uniforms.uMaxAlpha.value = 0.54;
      this.baseFogBgHex = biome.fogHex;
      this.baseFogOverlayHex = biome.fogHex;
      this.baseHemiHex = 0xf4f6fa;
      this.baseHemiGroundHex = 0x474a54;
      this.baseHemiIntensity = 0.84;
      this.baseKeyIntensity = 1.52;
    } else if (arenaId === 'hourglass_sanctum') {
      abyssLightUniforms.uAbyssMode.value = 0.0;
      // Les Sabliers: Twilight astronomical astrolabe sanctum — burnished gold, bronze & luminous temporal blue
      this.targetFogNear = 70;
      this.targetFogFar = 162;
      this.targetFogDensity = 0.12;
      this.setSceneFogAndBg(0x161b2a, this.targetFogNear, this.targetFogFar);
      this.hemiLight.color.setHex(0xfde68a);
      this.hemiLight.groundColor.setHex(0x1e293b);
      this.hemiLight.intensity = 0.92;
      this.keyLight.intensity = 1.62;
      this.abyssLight.color.setHex(0xfde68a);
      this.abyssLight.intensity = 9.5;
      this.floorMesh.visible = true;
      this.floorHoleUniforms.uHolesEnabled.value = 0;
      this.fogOverlayMesh.visible = true;
      this.fogOverlayMat.uniforms.uFogColor.value.setHex(0x1d2438);
      this.fogOverlayMat.uniforms.uNoiseScale.value = 0.062;
      this.fogOverlayMat.uniforms.uWindSpeed.value = 1.25;
      this.fogOverlayMat.uniforms.uDetail.value = 0.45;
      this.fogOverlayMat.uniforms.uMinAlpha.value = 0.0;
      this.fogOverlayMat.uniforms.uMaxAlpha.value = 0.46;
      this.baseFogBgHex = 0x161b2a;
      this.baseFogOverlayHex = 0x1d2438;
      this.baseHemiHex = 0xfde68a;
      this.baseHemiGroundHex = 0x1e293b;
      this.baseHemiIntensity = 0.92;
      this.baseKeyIntensity = 1.62;
    } else {
      abyssLightUniforms.uAbyssMode.value = 0.0;
      this.targetFogNear = 78;
      this.targetFogFar = 172;
      this.targetFogDensity = 0.08;
      this.setSceneFogAndBg(biome.fogHex, this.targetFogNear, this.targetFogFar);
      this.hemiLight.color.setHex(0xffffff);
      this.hemiLight.groundColor.setHex(0x5c5e66);
      this.hemiLight.intensity = 0.86;
      this.keyLight.intensity = 1.56;
      this.abyssLight.intensity = 0;
      this.floorMesh.visible = true;
      this.floorHoleUniforms.uHolesEnabled.value = 0;
      this.fogOverlayMesh.visible = true;
      this.fogOverlayMat.uniforms.uFogColor.value.setHex(biome.fogHex);
      this.fogOverlayMat.uniforms.uNoiseScale.value = 0.055;
      this.fogOverlayMat.uniforms.uWindSpeed.value = 1.0;
      this.fogOverlayMat.uniforms.uDetail.value = 0.35;
      this.fogOverlayMat.uniforms.uMinAlpha.value = 0.0;
      this.fogOverlayMat.uniforms.uMaxAlpha.value = 0.54;
      this.baseFogBgHex = biome.fogHex;
      this.baseFogOverlayHex = biome.fogHex;
      this.baseHemiHex = 0xffffff;
      this.baseHemiGroundHex = 0x5c5e66;
      this.baseHemiIntensity = 0.86;
      this.baseKeyIntensity = 1.56;
    }
    this.syncTesseractPlayerLightLevels();
    this.hadAtmosphericEvent = false;
    this.applyFogBlend(this.fogBlend);

    const effectiveMapStyleId: MapStyleId =
      this.currentMapStyleId === 'christmas' && (!this.seasonalDecorEnabled || arenaId !== 'base')
        ? 'default'
        : this.currentMapStyleId || 'default';
    const activeStyleId: MapStyleId = effectiveMapStyleId;
    const texKey =
      activeStyleId !== 'default' ? `style:${activeStyleId}` : `${biome.id}:${arenaId}`;
    let nextTex = this.floorTexCache.get(texKey);
    if (!nextTex) {
      nextTex = createSlabFloorTexture(biome, arenaId, activeStyleId);
      this.floorTexCache.set(texKey, nextTex);
    }
    const targetAniso = Math.min(
      this.qualityConfig.floorAnisotropy,
      this.renderer.capabilities.getMaxAnisotropy()
    );
    if (nextTex.anisotropy !== targetAniso) {
      nextTex.anisotropy = targetAniso;
      nextTex.needsUpdate = true;
    }
    const mat = this.floorMesh.material as THREE.MeshLambertMaterial;
    if (mat.map !== nextTex) {
      mat.map = nextTex;
      mat.needsUpdate = true;
    }
    this.floorTex = nextTex;

    const pMat = this.pillarPool.main.material as THREE.MeshToonMaterial;
    const sMat = this.spirePool.main.material as THREE.MeshToonMaterial;
    const tcMat = this.tallColumnPool.main.material as THREE.MeshToonMaterial;
    const tcFadeMat = this.tallColumnFadePool.material as THREE.MeshToonMaterial;
    const spMat = this.solidPyramidPool.main.material as THREE.MeshToonMaterial;
    const stMat = this.solidTorusPool.main.material as THREE.MeshToonMaterial;
    const soMat = this.solidOctaPool.main.material as THREE.MeshToonMaterial;
    const hgMat = this.hourglassPropPool.main.material as THREE.MeshToonMaterial;

    const mapStyle = getMapStyleDef(activeStyleId);
    const refFloorHex =
      mapStyle.id !== 'default' ? mapStyle.floorTintHex : arenaId === 'abyss' ? 0x1e2538 : biome.floorHex;
    this._atmoColorA.setHex(refFloorHex);
    this.activeFloorLuminance =
      0.2126 * this._atmoColorA.r + 0.7152 * this._atmoColorA.g + 0.0722 * this._atmoColorA.b;

    if (mapStyle.id !== 'default') {
      const isAbyss = arenaId === 'abyss';
      // Blend style atmosphere cleanly even on Abyss so dark readability stays dramatic
      this.targetFogNear = isAbyss ? Math.min(54, mapStyle.fogNear) : mapStyle.fogNear;
      this.targetFogFar = isAbyss ? Math.min(134, mapStyle.fogFar) : mapStyle.fogFar;
      this.targetFogDensity = Math.min(0.42, isAbyss ? Math.max(0.22, mapStyle.fogDensity) : mapStyle.fogDensity);

      this._atmoColorA.setHex(mapStyle.bgHex);
      if (isAbyss) this._atmoColorA.lerp(this._atmoColorB.setHex(0x040710), 0.72);
      const styledBgHex = this._atmoColorA.getHex();

      this._atmoColorA.setHex(mapStyle.fogOverlayHex);
      if (isAbyss) this._atmoColorA.lerp(this._atmoColorB.setHex(0x060b16), 0.68);
      const styledOverlayHex = this._atmoColorA.getHex();

      this.setSceneFogAndBg(styledBgHex, this.targetFogNear, this.targetFogFar);
      this.baseFogBgHex = styledBgHex;
      this.baseFogOverlayHex = styledOverlayHex;

      this.fogOverlayMat.uniforms.uFogColor.value.setHex(styledOverlayHex);
      this.fogOverlayMat.uniforms.uMinAlpha.value = Math.min(0.08, mapStyle.fogOverlayMinAlpha);
      this.fogOverlayMat.uniforms.uMaxAlpha.value = Math.min(0.48, mapStyle.fogOverlayMaxAlpha);

      this._atmoColorA.setHex(mapStyle.hemiSkyHex);
      if (isAbyss) this._atmoColorA.lerp(this._atmoColorB.setHex(0x1f2b44), 0.55);
      this.baseHemiHex = this._atmoColorA.getHex();

      this._atmoColorA.setHex(mapStyle.hemiGroundHex);
      if (isAbyss) this._atmoColorA.lerp(this._atmoColorB.setHex(0x05070e), 0.62);
      this.baseHemiGroundHex = this._atmoColorA.getHex();

      this.baseHemiIntensity = isAbyss ? Math.min(0.42, mapStyle.hemiIntensity * 0.42) : mapStyle.hemiIntensity;
      this.baseKeyIntensity = isAbyss ? Math.min(0.44, mapStyle.keyIntensity * 0.28) : mapStyle.keyIntensity;

      this.hemiLight.color.setHex(this.baseHemiHex);
      this.hemiLight.groundColor.setHex(this.baseHemiGroundHex);
      this.hemiLight.intensity = this.baseHemiIntensity;
      this.keyLight.color.setHex(mapStyle.keyColorHex);
      this.keyLight.intensity = this.baseKeyIntensity;

      // Custom map styles paint their own full-color bespoke floor texture, so keep tint pure white (dimmed on Abyss)
      mat.color.setHex(isAbyss ? 0x626b80 : 0xffffff);
      pMat.color.setHex(mapStyle.pillarHex);
      sMat.color.setHex(mapStyle.spireHex);
      tcMat.color.setHex(mapStyle.tallColHex);
      tcFadeMat.color.setHex(mapStyle.tallColHex);
      spMat.color.setHex(mapStyle.spireHex);
      stMat.color.setHex(mapStyle.tallColHex);
      soMat.color.setHex(mapStyle.anchorHex);
      hgMat.color.setHex(mapStyle.anchorHex);
      this.anchorMat.color.setHex(mapStyle.anchorHex);
      this.bossAccentMat.color.setHex(mapStyle.anchorHex);
      this.trailTileMat.uniforms.uSlabColor.value.setHex(mapStyle.trailSlabHex);
      this.hadAtmosphericEvent = false;
      this.applyFogBlend(this.fogBlend);
      this.fogOverlayMesh.visible =
        (!this.isMobileDevice && this.qualityConfig.fogOverlayAllArenas) || arenaId === 'fog_desert';
    } else {
      mat.color.setHex(0xffffff);
      this.keyLight.color.setHex(0xffffff);
      pMat.color.setHex(arenaId === 'abyss' ? 0x3b4664 : biome.pillarHex);
      sMat.color.setHex(
        arenaId === 'fog_desert'
          ? 0xb45309
          : arenaId === 'colossal_island'
            ? 0x047857
            : 0x4b4e57
      );
      tcMat.color.setHex(0x888f9e);
      tcFadeMat.color.setHex(0x888f9e);
      spMat.color.setHex(0xb45309);
      stMat.color.setHex(0x4338ca);
      soMat.color.setHex(0x059669);
      hgMat.color.setHex(0xc28a2e);
      this.anchorMat.color.setHex(biome.accentHex);
      this.bossAccentMat.color.setHex(biome.accentHex);
      this.trailTileMat.uniforms.uSlabColor.value
        .setHex(arenaId === 'abyss' ? 0x2a3350 : biome.floorHex)
        .lerp(new THREE.Color(0x23262e), arenaId === 'abyss' ? 0.38 : 0.62);
      this.fogOverlayMesh.visible =
        (!this.isMobileDevice && this.qualityConfig.fogOverlayAllArenas) || arenaId === 'fog_desert';
    }
    this.plinthCacheDirty = true;
  }

  private updateMapStyleDecor(timeSec: number, centerX: number, centerZ: number): void {
    if (
      this.bootStage < 3 ||
      !this.mapStyleBasePool ||
      !this.mapStyleMidPool ||
      !this.mapStyleTopPool ||
      !this.mapStyleGiftPool ||
      !this.mapStyleRibbonPool ||
      !this.mapStyleStarPool ||
      !this.mapStyleOrnamentPool ||
      !this.mapStyleColumnPool ||
      !this.mapStyleCrystalPool ||
      !this.mapStyleRingPool ||
      !this.mapStyleCanopyPool ||
      !this.mapStyleGroundPool ||
      !this.mapStyleAmbientPool
    ) {
      return;
    }
    const style = getMapStyleDef(this.currentMapStyleId);
    if (
      style.decorKind === 'none' ||
      style.id === 'default' ||
      (style.decorKind === 'christmas' && !this.seasonalDecorEnabled)
    ) {
      if (this.mapStyleBasePool.count > 0) this.mapStyleBasePool.count = 0;
      if (this.mapStyleMidPool.count > 0) this.mapStyleMidPool.count = 0;
      if (this.mapStyleTopPool.count > 0) this.mapStyleTopPool.count = 0;
      if (this.mapStyleGiftPool.count > 0) this.mapStyleGiftPool.count = 0;
      if (this.mapStyleRibbonPool.count > 0) this.mapStyleRibbonPool.count = 0;
      if (this.mapStyleStarPool.count > 0) this.mapStyleStarPool.count = 0;
      if (this.mapStyleOrnamentPool.count > 0) this.mapStyleOrnamentPool.count = 0;
      if (this.mapStyleColumnPool.count > 0) this.mapStyleColumnPool.count = 0;
      if (this.mapStyleCrystalPool.count > 0) this.mapStyleCrystalPool.count = 0;
      if (this.mapStyleRingPool.count > 0) this.mapStyleRingPool.count = 0;
      if (this.mapStyleCanopyPool.count > 0) this.mapStyleCanopyPool.count = 0;
      if (this.mapStyleGroundPool.count > 0) this.mapStyleGroundPool.count = 0;
      if (this.mapStyleAmbientPool.count > 0) this.mapStyleAmbientPool.count = 0;
      return;
    }

    // Tile landmarks on a continuous 3x3 world-locked grid around the player/camera
    // so decorations stay permanently anchored in world space with zero popping or disappearing.
    const cellSpan = 30;
    const baseCellX = Math.floor(centerX / cellSpan);
    const baseCellZ = Math.floor(centerZ / cellSpan);
    const maxDistSq = 46 * 46;
    const isLightSeasonalOnForeignArena =
      style.decorKind === 'christmas' && this.currentArenaId !== 'base';
    const propsPerCell =
      this.qualityPreset === 'ultra_low' || this.qualityPreset === 'low' || isLightSeasonalOnForeignArena
        ? 2
        : 3;
    const cellKey = `${style.id}:${this.currentArenaId}:${this.lastPlinthSeed}:${this.seasonalDecorEnabled ? 1 : 0}:${this.qualityPreset}:${baseCellX}:${baseCellZ}`;
    const shouldRebuildLandmarks =
      cellKey !== this.mapStyleDecorLastCellKey ||
      Math.abs(timeSec - this.mapStyleDecorLastRebuildTime) >= 0.032;

    if (shouldRebuildLandmarks) {
      this.mapStyleDecorLastCellKey = cellKey;
      this.mapStyleDecorLastRebuildTime = timeSec;

    let baseIdx = 0;
    let midIdx = 0;
    let topIdx = 0;
    let giftIdx = 0;
    let ribIdx = 0;
    let starIdx = 0;
    let ornIdx = 0;
    let colIdx = 0;
    let crysIdx = 0;
    let ringIdx = 0;
    let canopyIdx = 0;
    let groundIdx = 0;

    const pushInst = (
      pool: THREE.InstancedMesh,
      idx: number,
      max: number,
      x: number,
      y: number,
      z: number,
      rx: number,
      ry: number,
      rz: number,
      sx: number,
      sy: number,
      sz: number,
      hex: number
    ): number => {
      if (idx >= max) return idx;
      _pos.set(x, y, z);
      _euler.set(rx, ry, rz);
      _quat.setFromEuler(_euler);
      _scale.set(sx, sy, sz);
      _mat4.compose(_pos, _quat, _scale);
      pool.setMatrixAt(idx, _mat4);
      pool.setColorAt(idx, this._atmoColorA.setHex(hex));
      return idx + 1;
    };

    const pushGiftBox = (gx: number, gz: number, gs: number, yaw: number, boxHex: number, ribHex: number): void => {
      if (giftIdx >= 128 || ribIdx + 1 >= 220) return;
      if (
        this.currentArenaId === 'colossal_island' &&
        !isOnColossalTerrain(gx, gz, 1.5, this.lastPlinthSeed)
      ) {
        return;
      }
      const y = 0.425 * gs;
      giftIdx = pushInst(this.mapStyleGiftPool, giftIdx, 128, gx, y, gz, 0, yaw, 0, gs, gs, gs, boxHex);
      ribIdx = pushInst(this.mapStyleRibbonPool, ribIdx, 220, gx, y, gz, 0, yaw, 0, gs, gs, gs, ribHex);
      ribIdx = pushInst(
        this.mapStyleRibbonPool,
        ribIdx,
        220,
        gx,
        y,
        gz,
        0,
        yaw + Math.PI * 0.5,
        0,
        gs,
        gs,
        gs,
        ribHex
      );
    };

    const pal = style.decorPalette;
    const kind = style.decorKind;

    const hashUnit = (a: number, b: number, salt: number): number => {
      let h =
        Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^
        Math.imul(b ^ 0xc2b2ae35, 0x27d4eb2f) ^
        Math.imul(salt, 0x165667b1);
      h ^= h >>> 15;
      h = Math.imul(h, 0x2c1b3c6d);
      h ^= h >>> 12;
      return ((h >>> 0) & 0xffff) / 65536;
    };

    for (let oz = -1; oz <= 1; oz++) {
      for (let ox = -1; ox <= 1; ox++) {
        const cx = baseCellX + ox;
        const cz = baseCellZ + oz;
        for (let slot = 0; slot < propsPerCell; slot++) {
          const u1 = hashUnit(cx, cz, slot * 7 + 1);
          const u2 = hashUnit(cx, cz, slot * 7 + 2);
          const u3 = hashUnit(cx, cz, slot * 7 + 3);
          const u4 = hashUnit(cx, cz, slot * 7 + 4);
          const rawX = (cx + 0.14 + u1 * 0.72) * cellSpan;
          const rawZ = (cz + 0.14 + u2 * 0.72) * cellSpan;

          // Keep the central Title/lobby spawn plinth clear, never cull near moving player
          if (rawX * rawX + rawZ * rawZ < 76) continue;
          const dx = rawX - centerX;
          const dz = rawZ - centerZ;
          if (dx * dx + dz * dz > maxDistSq) continue;
          // Strict ground validation: never float trees, snowmen, or gifts over abyssal voids
          if (
            this.currentArenaId === 'colossal_island' &&
            !isOnColossalTerrain(rawX, rawZ, 3.0, this.lastPlinthSeed)
          ) {
            continue;
          }

          const seedIdx = Math.floor(u4 * 1024) + slot * 13;
          const ang = u3 * Math.PI * 2;
          const s = 0.86 + u3 * 0.5;
          const variant = u4; // 0..1 deterministic archetype mix per landmark

          if (kind === 'christmas') {
            if (variant < 0.56) {
              // Primary: Tiered snowy pine tree + trunk + spinning star + baubles + 1-2 gifts
              groundIdx = pushInst(
                this.mapStyleGroundPool,
                groundIdx,
                120,
                rawX,
                0.04,
                rawZ,
                0,
                ang,
                0,
                2.0 * s,
                1,
                2.0 * s,
                0xe0f2fe
              );
              colIdx = pushInst(
                this.mapStyleColumnPool,
                colIdx,
                160,
                rawX,
                0.46 * s,
                rawZ,
                0,
                0,
                0,
                0.55 * s,
                0.42 * s,
                0.55 * s,
                0x6b3f23
              );
              baseIdx = pushInst(
                this.mapStyleBasePool,
                baseIdx,
                64,
                rawX,
                1.42 * s,
                rawZ,
                0,
                ang,
                0,
                1.12 * s,
                0.98 * s,
                1.12 * s,
                0x14532d
              );
              midIdx = pushInst(
                this.mapStyleMidPool,
                midIdx,
                64,
                rawX,
                2.58 * s,
                rawZ,
                0,
                ang + 0.4,
                0,
                1.02 * s,
                0.94 * s,
                1.02 * s,
                0x15803d
              );
              topIdx = pushInst(
                this.mapStyleTopPool,
                topIdx,
                64,
                rawX,
                3.6 * s,
                rawZ,
                0,
                ang + 0.8,
                0,
                0.9 * s,
                0.9 * s,
                0.9 * s,
                seedIdx % 2 === 0 ? 0xf8fafc : 0x16a34a
              );
              starIdx = pushInst(
                this.mapStyleStarPool,
                starIdx,
                80,
                rawX,
                4.62 * s + Math.sin(timeSec * 2.6 + seedIdx) * 0.08,
                rawZ,
                0,
                timeSec * 1.8 + seedIdx,
                0.25,
                0.95 * s,
                0.95 * s,
                0.95 * s,
                0xfacc15
              );

              const giftsHere = seedIdx % 2 === 0 ? 2 : 1;
              for (let g = 0; g < giftsHere; g++) {
                const gAng = ang + 1.2 + g * 2.1;
                const gx = rawX + Math.cos(gAng) * (1.55 * s);
                const gz = rawZ + Math.sin(gAng) * (1.55 * s);
                const gs = 0.68 + ((seedIdx + g * 3) % 4) * 0.13;
                const boxHex = pal[(seedIdx + g) % pal.length];
                const ribHex = boxHex === 0xfacc15 ? 0xdc2626 : boxHex === 0xdc2626 ? 0xfacc15 : 0xffffff;
                pushGiftBox(gx, gz, gs, (seedIdx * 0.7 + g * 1.1) % Math.PI, boxHex, ribHex);
              }

              for (let b = 0; b < 3; b++) {
                const bAng = b * 2.094 + seedIdx * 0.9 + timeSec * 0.25;
                const bR = (0.76 + b * 0.22) * s;
                const by = (1.3 + b * 0.78) * s;
                ornIdx = pushInst(
                  this.mapStyleOrnamentPool,
                  ornIdx,
                  160,
                  rawX + Math.cos(bAng) * bR,
                  by,
                  rawZ + Math.sin(bAng) * bR,
                  0,
                  0,
                  0,
                  0.92 * s,
                  0.92 * s,
                  0.92 * s,
                  b === 0 ? 0xfacc15 : b === 1 ? 0xef4444 : 0x38bdf8
                );
              }
            } else if (variant < 0.86) {
              // Secondary: Standalone cluster of 1-3 wrapped little gifts without a tree!
              groundIdx = pushInst(
                this.mapStyleGroundPool,
                groundIdx,
                120,
                rawX,
                0.04,
                rawZ,
                0,
                ang,
                0,
                1.45 * s,
                1,
                1.45 * s,
                0xe0f2fe
              );
              const count = 1 + (seedIdx % 3);
              for (let g = 0; g < count; g++) {
                const spread = count === 1 ? 0 : 0.72 * s;
                const gAng = ang + (g * Math.PI * 2) / count;
                const gx = rawX + Math.cos(gAng) * spread;
                const gz = rawZ + Math.sin(gAng) * spread;
                const gs = (g === 0 ? 0.88 : 0.56 + (g % 2) * 0.16) * (0.9 + (seedIdx % 3) * 0.08);
                const boxHex = pal[(seedIdx + g * 2) % pal.length];
                const ribHex = boxHex === 0xfacc15 ? 0xdc2626 : boxHex === 0xdc2626 ? 0xfacc15 : 0xffffff;
                pushGiftBox(gx, gz, gs, ang + g * 0.9, boxHex, ribHex);
                if (g === 0) {
                  starIdx = pushInst(
                    this.mapStyleStarPool,
                    starIdx,
                    80,
                    gx,
                    0.96 * gs,
                    gz,
                    0,
                    ang + timeSec * 0.6,
                    0,
                    0.52 * gs,
                    0.35 * gs,
                    0.52 * gs,
                    ribHex
                  );
                }
              }
            } else {
              // Accent: Little festive snowman with scarf, top hat & glowing buttons
              const sc = 0.85 * s;
              groundIdx = pushInst(
                this.mapStyleGroundPool,
                groundIdx,
                120,
                rawX,
                0.04,
                rawZ,
                0,
                ang,
                0,
                1.35 * sc,
                1,
                1.35 * sc,
                0xe0f2fe
              );
              canopyIdx = pushInst(
                this.mapStyleCanopyPool,
                canopyIdx,
                160,
                rawX,
                0.68 * sc,
                rawZ,
                0,
                ang,
                0,
                0.78 * sc,
                0.72 * sc,
                0.78 * sc,
                0xf8fafc
              );
              canopyIdx = pushInst(
                this.mapStyleCanopyPool,
                canopyIdx,
                160,
                rawX,
                1.52 * sc,
                rawZ,
                0,
                ang + 0.5,
                0,
                0.56 * sc,
                0.54 * sc,
                0.56 * sc,
                0xffffff
              );
              ringIdx = pushInst(
                this.mapStyleRingPool,
                ringIdx,
                110,
                rawX,
                1.18 * sc,
                rawZ,
                Math.PI * 0.5,
                0,
                0,
                0.48 * sc,
                0.48 * sc,
                0.55 * sc,
                0xdc2626
              );
              colIdx = pushInst(
                this.mapStyleColumnPool,
                colIdx,
                160,
                rawX,
                2.18 * sc,
                rawZ,
                0,
                0,
                0,
                0.62 * sc,
                0.28 * sc,
                0.62 * sc,
                0x18181b
              );
              ornIdx = pushInst(
                this.mapStyleOrnamentPool,
                ornIdx,
                160,
                rawX + Math.cos(ang) * 0.56 * sc,
                1.56 * sc,
                rawZ + Math.sin(ang) * 0.56 * sc,
                0,
                0,
                0,
                0.58 * sc,
                0.58 * sc,
                0.58 * sc,
                0xf97316
              );
            }
          } else if (kind === 'sakura') {
            if (variant < 0.54) {
              // Primary A: Blooming Cherry Blossom Tree with angled branches, layered pink canopy & hanging lanterns
              groundIdx = pushInst(
                this.mapStyleGroundPool,
                groundIdx,
                120,
                rawX,
                0.04,
                rawZ,
                0,
                ang,
                0,
                2.25 * s,
                1,
                2.25 * s,
                0xf9a8d4
              );
              const leanX = Math.cos(ang) * 0.14;
              const leanZ = Math.sin(ang) * 0.14;
              // Mahogany trunk
              colIdx = pushInst(
                this.mapStyleColumnPool,
                colIdx,
                160,
                rawX,
                1.25 * s,
                rawZ,
                leanZ,
                ang,
                -leanX,
                0.58 * s,
                1.18 * s,
                0.58 * s,
                0x4a2534
              );
              // Two outward branches
              const bx1 = rawX + Math.cos(ang) * 0.65 * s;
              const bz1 = rawZ + Math.sin(ang) * 0.65 * s;
              colIdx = pushInst(
                this.mapStyleColumnPool,
                colIdx,
                160,
                bx1,
                2.35 * s,
                bz1,
                Math.sin(ang) * 0.58,
                ang,
                -Math.cos(ang) * 0.58,
                0.28 * s,
                0.78 * s,
                0.28 * s,
                0x5c2c40
              );
              const bx2 = rawX + Math.cos(ang + 2.3) * 0.58 * s;
              const bz2 = rawZ + Math.sin(ang + 2.3) * 0.58 * s;
              colIdx = pushInst(
                this.mapStyleColumnPool,
                colIdx,
                160,
                bx2,
                2.25 * s,
                bz2,
                Math.sin(ang + 2.3) * 0.54,
                ang + 2.3,
                -Math.cos(ang + 2.3) * 0.54,
                0.26 * s,
                0.7 * s,
                0.26 * s,
                0x5c2c40
              );
              // 4 fluffy blossom canopy clouds
              const sway = Math.sin(timeSec * 1.1 + seedIdx) * 0.08;
              canopyIdx = pushInst(
                this.mapStyleCanopyPool,
                canopyIdx,
                160,
                rawX + sway,
                3.25 * s,
                rawZ,
                0.2,
                ang,
                0,
                1.48 * s,
                0.96 * s,
                1.48 * s,
                0xf472b6
              );
              canopyIdx = pushInst(
                this.mapStyleCanopyPool,
                canopyIdx,
                160,
                rawX + Math.cos(ang) * 1.05 * s + sway,
                2.95 * s,
                rawZ + Math.sin(ang) * 1.05 * s,
                0.4,
                ang + 1.1,
                0.2,
                1.12 * s,
                0.76 * s,
                1.12 * s,
                0xf9a8d4
              );
              canopyIdx = pushInst(
                this.mapStyleCanopyPool,
                canopyIdx,
                160,
                rawX + Math.cos(ang + 2.2) * 0.98 * s - sway,
                2.88 * s,
                rawZ + Math.sin(ang + 2.2) * 0.98 * s,
                0.1,
                ang + 2.2,
                0.3,
                1.05 * s,
                0.72 * s,
                1.05 * s,
                0xfbcfe8
              );
              canopyIdx = pushInst(
                this.mapStyleCanopyPool,
                canopyIdx,
                160,
                rawX + Math.cos(ang + 4.2) * 0.8 * s,
                3.55 * s,
                rawZ + Math.sin(ang + 4.2) * 0.8 * s,
                0.3,
                ang + 3.4,
                0.1,
                0.92 * s,
                0.68 * s,
                0.92 * s,
                0xfff1f2
              );
              // Hanging warm paper lantern beneath branch
              const lx = rawX + Math.cos(ang) * 1.15 * s;
              const lz = rawZ + Math.sin(ang) * 1.15 * s;
              const lBob = Math.sin(timeSec * 2.0 + seedIdx) * 0.06;
              ornIdx = pushInst(
                this.mapStyleOrnamentPool,
                ornIdx,
                160,
                lx,
                2.08 * s + lBob,
                lz,
                0,
                0,
                0,
                1.25 * s,
                1.65 * s,
                1.25 * s,
                0xfde68a
              );
            } else if (variant < 0.8) {
              // Primary B: Vermilion Torii Shrine Gate
              const cosA = Math.cos(ang);
              const sinA = Math.sin(ang);
              const halfW = 1.25 * s;
              const px1 = rawX - cosA * halfW;
              const pz1 = rawZ - sinA * halfW;
              const px2 = rawX + cosA * halfW;
              const pz2 = rawZ + sinA * halfW;
              // Dark stone plinth bases
              giftIdx = pushInst(
                this.mapStyleGiftPool,
                giftIdx,
                128,
                px1,
                0.24 * s,
                pz1,
                0,
                -ang,
                0,
                0.62 * s,
                0.56 * s,
                0.62 * s,
                0x3f2637
              );
              giftIdx = pushInst(
                this.mapStyleGiftPool,
                giftIdx,
                128,
                px2,
                0.24 * s,
                pz2,
                0,
                -ang,
                0,
                0.62 * s,
                0.56 * s,
                0.62 * s,
                0x3f2637
              );
              // Twin vermilion pillars
              colIdx = pushInst(
                this.mapStyleColumnPool,
                colIdx,
                160,
                px1,
                1.78 * s,
                pz1,
                0,
                0,
                0,
                0.46 * s,
                1.48 * s,
                0.46 * s,
                0xbe123c
              );
              colIdx = pushInst(
                this.mapStyleColumnPool,
                colIdx,
                160,
                px2,
                1.78 * s,
                pz2,
                0,
                0,
                0,
                0.46 * s,
                1.48 * s,
                0.46 * s,
                0xbe123c
              );
              // Secondary lower tie beam (nuki)
              giftIdx = pushInst(
                this.mapStyleGiftPool,
                giftIdx,
                128,
                rawX,
                2.78 * s,
                rawZ,
                0,
                -ang,
                0,
                3.45 * s,
                0.28 * s,
                0.34 * s,
                0xe11d48
              );
              // Wide upper lintel (kasagi) + dark cap
              giftIdx = pushInst(
                this.mapStyleGiftPool,
                giftIdx,
                128,
                rawX,
                3.42 * s,
                rawZ,
                0,
                -ang,
                0,
                4.1 * s,
                0.36 * s,
                0.46 * s,
                0xbe123c
              );
              giftIdx = pushInst(
                this.mapStyleGiftPool,
                giftIdx,
                128,
                rawX,
                3.66 * s,
                rawZ,
                0,
                -ang,
                0,
                4.35 * s,
                0.18 * s,
                0.52 * s,
                0x3f1d38
              );
              // Center golden shrine plaque
              ribIdx = pushInst(
                this.mapStyleRibbonPool,
                ribIdx,
                220,
                rawX,
                3.1 * s,
                rawZ,
                0,
                -ang,
                0,
                0.36 * s,
                0.56 * s,
                1.2 * s,
                0xfde68a
              );
            } else {
              // Secondary: Standalone Japanese Stone Tōrō Lantern
              colIdx = pushInst(
                this.mapStyleColumnPool,
                colIdx,
                160,
                rawX,
                0.78 * s,
                rawZ,
                0,
                ang,
                0,
                0.48 * s,
                0.72 * s,
                0.48 * s,
                0xd6c1ca
              );
              giftIdx = pushInst(
                this.mapStyleGiftPool,
                giftIdx,
                128,
                rawX,
                1.68 * s,
                rawZ,
                0,
                ang,
                0,
                0.72 * s,
                0.22 * s,
                0.72 * s,
                0x8f6b7d
              );
              ornIdx = pushInst(
                this.mapStyleOrnamentPool,
                ornIdx,
                160,
                rawX,
                2.04 * s,
                rawZ,
                0,
                timeSec * 0.5,
                0,
                1.5 * s,
                1.55 * s,
                1.5 * s,
                0xfef08a
              );
              topIdx = pushInst(
                this.mapStyleTopPool,
                topIdx,
                64,
                rawX,
                2.64 * s,
                rawZ,
                0,
                ang,
                0,
                1.35 * s,
                0.42 * s,
                1.35 * s,
                0x5b2c49
              );
              groundIdx = pushInst(
                this.mapStyleGroundPool,
                groundIdx,
                120,
                rawX,
                0.04,
                rawZ,
                0,
                ang,
                0,
                1.2 * s,
                1,
                1.2 * s,
                0xfde68a
              );
            }
          } else if (kind === 'aurora') {
            if (variant < 0.56) {
              // Primary A: Dramatic Clustered Glacial Ice Crystals (3-4 tilted hexagonal spires)
              groundIdx = pushInst(
                this.mapStyleGroundPool,
                groundIdx,
                120,
                rawX,
                0.04,
                rawZ,
                0,
                ang,
                0,
                2.1 * s,
                1,
                2.1 * s,
                0x67e8f9
              );
              // Central tall spire
              crysIdx = pushInst(
                this.mapStyleCrystalPool,
                crysIdx,
                140,
                rawX,
                1.78 * s,
                rawZ,
                0.08,
                ang,
                -0.1,
                1.18 * s,
                1.48 * s,
                1.18 * s,
                0x38bdf8
              );
              // 3 angled flanking crystal shards
              for (let k = 0; k < 3; k++) {
                const kAng = ang + k * 2.15 + 0.4;
                const dist = 0.72 * s;
                const kx = rawX + Math.cos(kAng) * dist;
                const kz = rawZ + Math.sin(kAng) * dist;
                const hScale = (0.72 + (k === 1 ? 0.32 : 0.14)) * s;
                const tilt = 0.34 + (k % 2) * 0.14;
                const shardHex = k === 0 ? 0x2dd4bf : k === 1 ? 0x7dd3fc : 0x34d399;
                crysIdx = pushInst(
                  this.mapStyleCrystalPool,
                  crysIdx,
                  140,
                  kx,
                  1.05 * hScale,
                  kz,
                  Math.sin(kAng) * tilt,
                  kAng,
                  -Math.cos(kAng) * tilt,
                  0.74 * s,
                  hScale,
                  0.74 * s,
                  shardHex
                );
              }
              // Floating glowing aurora prism shard above
              starIdx = pushInst(
                this.mapStyleStarPool,
                starIdx,
                80,
                rawX,
                4.25 * s + Math.sin(timeSec * 1.9 + seedIdx) * 0.25,
                rawZ,
                timeSec * 0.6,
                timeSec * 1.1 + seedIdx,
                0.2,
                1.05 * s,
                1.55 * s,
                1.05 * s,
                0x6ee7b7
              );
            } else if (variant < 0.82) {
              // Primary B: Shimmering Aurora Light Curtain framed by twin ice monoliths
              const cosA = Math.cos(ang);
              const sinA = Math.sin(ang);
              const span = 1.45 * s;
              crysIdx = pushInst(
                this.mapStyleCrystalPool,
                crysIdx,
                140,
                rawX - cosA * span,
                1.55 * s,
                rawZ - sinA * span,
                0,
                ang,
                0.14,
                0.85 * s,
                1.25 * s,
                0.85 * s,
                0x0284c7
              );
              crysIdx = pushInst(
                this.mapStyleCrystalPool,
                crysIdx,
                140,
                rawX + cosA * span,
                1.55 * s,
                rawZ + sinA * span,
                0,
                ang,
                -0.14,
                0.85 * s,
                1.25 * s,
                0.85 * s,
                0x0d9488
              );
              // 3 undulating vertical aurora light ribbons between the monoliths
              for (let r = -1; r <= 1; r++) {
                const wave = Math.sin(timeSec * 1.7 + seedIdx + r * 0.9) * 0.22;
                const rx = rawX + cosA * (r * 0.72 * s) - sinA * wave;
                const rz = rawZ + sinA * (r * 0.72 * s) + cosA * wave;
                const ribHex = r === 0 ? 0x34d399 : r < 0 ? 0x2dd4bf : 0x38bdf8;
                ribIdx = pushInst(
                  this.mapStyleRibbonPool,
                  ribIdx,
                  220,
                  rx,
                  2.35 * s + Math.cos(timeSec * 1.4 + r) * 0.16,
                  rz,
                  0,
                  -ang,
                  0,
                  0.68 * s,
                  3.1 * s,
                  0.35 * s,
                  ribHex
                );
              }
              ringIdx = pushInst(
                this.mapStyleRingPool,
                ringIdx,
                110,
                rawX,
                4.15 * s,
                rawZ,
                Math.PI * 0.5 + Math.sin(timeSec + seedIdx) * 0.12,
                0,
                ang,
                1.2 * s,
                1.2 * s,
                0.9 * s,
                0xa7f3d0
              );
            } else {
              // Secondary: Fractured Glacial Ice Floe Slab + Frost Crystals
              giftIdx = pushInst(
                this.mapStyleGiftPool,
                giftIdx,
                128,
                rawX,
                0.16 * s,
                rawZ,
                0,
                ang,
                0,
                2.3 * s,
                0.38 * s,
                1.7 * s,
                0xbae6fd
              );
              crysIdx = pushInst(
                this.mapStyleCrystalPool,
                crysIdx,
                140,
                rawX + Math.cos(ang) * 0.45 * s,
                0.88 * s,
                rawZ + Math.sin(ang) * 0.45 * s,
                0.22,
                ang + 0.6,
                0.18,
                0.55 * s,
                0.72 * s,
                0.55 * s,
                0x34d399
              );
              ornIdx = pushInst(
                this.mapStyleOrnamentPool,
                ornIdx,
                160,
                rawX - Math.cos(ang) * 0.5 * s,
                0.75 * s + Math.sin(timeSec * 2.2 + seedIdx) * 0.14,
                rawZ - Math.sin(ang) * 0.5 * s,
                0,
                0,
                0,
                0.9 * s,
                0.9 * s,
                0.9 * s,
                0xe0f2fe
              );
            }
          } else if (kind === 'ember') {
            if (variant < 0.52) {
              // Primary A: Giant's Causeway Stepped Hexagonal Basalt Columns + Molten Lava Seams
              groundIdx = pushInst(
                this.mapStyleGroundPool,
                groundIdx,
                120,
                rawX,
                0.04,
                rawZ,
                0,
                ang,
                0,
                2.2 * s,
                1,
                2.2 * s,
                0xf97316
              );
              // Central tall dark basalt pillar
              colIdx = pushInst(
                this.mapStyleColumnPool,
                colIdx,
                160,
                rawX,
                1.85 * s,
                rawZ,
                0,
                ang,
                0,
                1.08 * s,
                1.68 * s,
                1.08 * s,
                0x1c1917
              );
              // 3 staggered flanking hexagonal basalt columns
              for (let k = 0; k < 3; k++) {
                const kAng = ang + k * 2.094;
                const kx = rawX + Math.cos(kAng) * 0.92 * s;
                const kz = rawZ + Math.sin(kAng) * 0.92 * s;
                const h = (0.68 + k * 0.28) * s;
                colIdx = pushInst(
                  this.mapStyleColumnPool,
                  colIdx,
                  160,
                  kx,
                  h * 1.1,
                  kz,
                  0,
                  kAng,
                  0,
                  0.85 * s,
                  h,
                  0.85 * s,
                  k === 1 ? 0x292524 : 0x3b2f2d
                );
              }
              // Glowing vertical molten magma veins slicing between basalt pillars
              ribIdx = pushInst(
                this.mapStyleRibbonPool,
                ribIdx,
                220,
                rawX,
                1.75 * s,
                rawZ,
                0,
                ang + 0.5,
                0,
                1.25 * s,
                3.1 * s,
                0.9 * s,
                0xf97316
              );
              // Hovering incandescent solar-ember core above tallest pillar
              const pulse = 1 + Math.sin(timeSec * 3.2 + seedIdx) * 0.14;
              ornIdx = pushInst(
                this.mapStyleOrnamentPool,
                ornIdx,
                160,
                rawX,
                4.25 * s + Math.sin(timeSec * 1.8 + seedIdx) * 0.16,
                rawZ,
                0,
                0,
                0,
                1.6 * s * pulse,
                1.6 * s * pulse,
                1.6 * s * pulse,
                0xfde047
              );
            } else if (variant < 0.82) {
              // Primary B: Volcanic Magma Caldera Crater with bubbling lava lake
              baseIdx = pushInst(
                this.mapStyleBasePool,
                baseIdx,
                64,
                rawX,
                0.56 * s,
                rawZ,
                0,
                ang,
                0,
                1.55 * s,
                0.48 * s,
                1.55 * s,
                0x291d1a
              );
              // Glowing molten crater core
              canopyIdx = pushInst(
                this.mapStyleCanopyPool,
                canopyIdx,
                160,
                rawX,
                0.92 * s,
                rawZ,
                0,
                timeSec * 0.4 + seedIdx,
                0,
                0.92 * s,
                0.24 * s,
                0.92 * s,
                0xf97316
              );
              ringIdx = pushInst(
                this.mapStyleRingPool,
                ringIdx,
                110,
                rawX,
                1.08 * s,
                rawZ,
                Math.PI * 0.5,
                0,
                0,
                0.86 * s,
                0.86 * s,
                0.86 * s,
                0xfacc15
              );
              // Rising fiery sparks
              const sparkPhase = (timeSec * 0.7 + u3) % 1;
              starIdx = pushInst(
                this.mapStyleStarPool,
                starIdx,
                80,
                rawX + Math.sin(timeSec * 2 + seedIdx) * 0.3,
                1.25 * s + sparkPhase * 2.4 * s,
                rawZ + Math.cos(timeSec * 2 + seedIdx) * 0.3,
                timeSec * 2,
                timeSec * 3,
                0,
                (1 - sparkPhase * 0.5) * 0.9 * s,
                (1 - sparkPhase * 0.5) * 0.9 * s,
                (1 - sparkPhase * 0.5) * 0.9 * s,
                0xfde047
              );
            } else {
              // Secondary: Jagged Obsidian Volcanic Spikes & Glowing Coals
              crysIdx = pushInst(
                this.mapStyleCrystalPool,
                crysIdx,
                140,
                rawX,
                1.18 * s,
                rawZ,
                0.28,
                ang,
                -0.2,
                0.85 * s,
                1.05 * s,
                0.85 * s,
                0x1c1413
              );
              crysIdx = pushInst(
                this.mapStyleCrystalPool,
                crysIdx,
                140,
                rawX + Math.cos(ang + 1.8) * 0.75 * s,
                0.78 * s,
                rawZ + Math.sin(ang + 1.8) * 0.75 * s,
                -0.32,
                ang + 1.8,
                0.22,
                0.62 * s,
                0.72 * s,
                0.62 * s,
                0x2e1f1c
              );
              canopyIdx = pushInst(
                this.mapStyleCanopyPool,
                canopyIdx,
                160,
                rawX - Math.cos(ang) * 0.65 * s,
                0.36 * s,
                rawZ - Math.sin(ang) * 0.65 * s,
                0,
                ang,
                0,
                0.52 * s,
                0.38 * s,
                0.52 * s,
                0xea580c
              );
            }
          } else if (kind === 'synthwave') {
            if (variant < 0.46) {
              // Primary A: Upright Outrun Concentric Neon Ring Portal
              groundIdx = pushInst(
                this.mapStyleGroundPool,
                groundIdx,
                120,
                rawX,
                0.04,
                rawZ,
                0,
                ang,
                0,
                2.3 * s,
                1,
                2.3 * s,
                0xec4899
              );
              // Dark synthwave pedestal
              giftIdx = pushInst(
                this.mapStyleGiftPool,
                giftIdx,
                128,
                rawX,
                0.26 * s,
                rawZ,
                0,
                ang,
                0,
                2.5 * s,
                0.58 * s,
                1.1 * s,
                0x1e1b4b
              );
              // Outer upright electric cyan neon ring
              ringIdx = pushInst(
                this.mapStyleRingPool,
                ringIdx,
                110,
                rawX,
                2.35 * s,
                rawZ,
                0,
                ang + timeSec * 0.35,
                0,
                1.48 * s,
                1.48 * s,
                1.1 * s,
                0x22d3ee
              );
              // Inner counter-rotating hot magenta neon ring
              ringIdx = pushInst(
                this.mapStyleRingPool,
                ringIdx,
                110,
                rawX,
                2.35 * s,
                rawZ,
                0,
                ang - timeSec * 0.65,
                0.28,
                1.02 * s,
                1.02 * s,
                1.0 * s,
                0xec4899
              );
              // Floating golden wireframe-style star core
              starIdx = pushInst(
                this.mapStyleStarPool,
                starIdx,
                80,
                rawX,
                2.35 * s + Math.sin(timeSec * 2.4 + seedIdx) * 0.16,
                rawZ,
                timeSec * 1.1,
                timeSec * 1.6 + seedIdx,
                0,
                1.2 * s,
                1.2 * s,
                1.2 * s,
                0xfde047
              );
            } else if (variant < 0.76) {
              // Primary B: Cyber Neon Laser Pylon Tower with glowing horizontal rings & light strips
              giftIdx = pushInst(
                this.mapStyleGiftPool,
                giftIdx,
                128,
                rawX,
                1.75 * s,
                rawZ,
                0,
                ang,
                0,
                0.88 * s,
                4.1 * s,
                0.88 * s,
                0x2e1065
              );
              ribIdx = pushInst(
                this.mapStyleRibbonPool,
                ribIdx,
                220,
                rawX,
                1.82 * s,
                rawZ,
                0,
                ang,
                0,
                0.98 * s,
                3.75 * s,
                0.7 * s,
                0x22d3ee
              );
              ringIdx = pushInst(
                this.mapStyleRingPool,
                ringIdx,
                110,
                rawX,
                1.45 * s + Math.sin(timeSec * 2 + seedIdx) * 0.14,
                rawZ,
                Math.PI * 0.5,
                0,
                0,
                0.82 * s,
                0.82 * s,
                0.82 * s,
                0xec4899
              );
              ringIdx = pushInst(
                this.mapStyleRingPool,
                ringIdx,
                110,
                rawX,
                2.85 * s - Math.sin(timeSec * 2 + seedIdx) * 0.14,
                rawZ,
                Math.PI * 0.5,
                0,
                0,
                0.68 * s,
                0.68 * s,
                0.68 * s,
                0x22d3ee
              );
              ornIdx = pushInst(
                this.mapStyleOrnamentPool,
                ornIdx,
                160,
                rawX,
                3.95 * s,
                rawZ,
                0,
                0,
                0,
                1.35 * s,
                1.35 * s,
                1.35 * s,
                0xf472b6
              );
            } else {
              // Secondary: Levitating Outrun Cyber Pyramid over neon grid ring
              groundIdx = pushInst(
                this.mapStyleGroundPool,
                groundIdx,
                120,
                rawX,
                0.04,
                rawZ,
                0,
                ang,
                0,
                1.85 * s,
                1,
                1.85 * s,
                0x22d3ee
              );
              const hover = 0.28 + Math.sin(timeSec * 1.9 + seedIdx) * 0.16;
              baseIdx = pushInst(
                this.mapStyleBasePool,
                baseIdx,
                64,
                rawX,
                1.18 * s + hover,
                rawZ,
                0,
                timeSec * 0.45 + seedIdx,
                0,
                1.05 * s,
                0.92 * s,
                1.05 * s,
                0x312e81
              );
              ringIdx = pushInst(
                this.mapStyleRingPool,
                ringIdx,
                110,
                rawX,
                0.42 * s + hover * 0.5,
                rawZ,
                Math.PI * 0.5,
                0,
                0,
                1.18 * s,
                1.18 * s,
                0.8 * s,
                0xec4899
              );
              starIdx = pushInst(
                this.mapStyleStarPool,
                starIdx,
                80,
                rawX,
                2.85 * s + hover,
                rawZ,
                0,
                timeSec * 2.1,
                0,
                0.95 * s,
                0.95 * s,
                0.95 * s,
                0x22d3ee
              );
            }
          } else if (kind === 'gilded') {
            if (variant < 0.46) {
              // Primary A: Classical Ivory Marble Temple Archway (twin fluted columns + lintel + golden medallion)
              const cosA = Math.cos(ang);
              const sinA = Math.sin(ang);
              const span = 1.18 * s;
              const px1 = rawX - cosA * span;
              const pz1 = rawZ - sinA * span;
              const px2 = rawX + cosA * span;
              const pz2 = rawZ + sinA * span;
              // Stepped marble plinths
              giftIdx = pushInst(
                this.mapStyleGiftPool,
                giftIdx,
                128,
                px1,
                0.22 * s,
                pz1,
                0,
                -ang,
                0,
                0.92 * s,
                0.52 * s,
                0.92 * s,
                0xe7d8b9
              );
              giftIdx = pushInst(
                this.mapStyleGiftPool,
                giftIdx,
                128,
                px2,
                0.22 * s,
                pz2,
                0,
                -ang,
                0,
                0.92 * s,
                0.52 * s,
                0.92 * s,
                0xe7d8b9
              );
              // Twin ivory marble columns
              colIdx = pushInst(
                this.mapStyleColumnPool,
                colIdx,
                160,
                px1,
                1.78 * s,
                pz1,
                0,
                0,
                0,
                0.76 * s,
                1.35 * s,
                0.76 * s,
                0xfaf6ee
              );
              colIdx = pushInst(
                this.mapStyleColumnPool,
                colIdx,
                160,
                px2,
                1.78 * s,
                pz2,
                0,
                0,
                0,
                0.76 * s,
                1.35 * s,
                0.76 * s,
                0xfaf6ee
              );
              // Golden capitals
              ringIdx = pushInst(
                this.mapStyleRingPool,
                ringIdx,
                110,
                px1,
                3.18 * s,
                pz1,
                Math.PI * 0.5,
                0,
                0,
                0.42 * s,
                0.42 * s,
                0.7 * s,
                0xf59e0b
              );
              ringIdx = pushInst(
                this.mapStyleRingPool,
                ringIdx,
                110,
                px2,
                3.18 * s,
                pz2,
                Math.PI * 0.5,
                0,
                0,
                0.42 * s,
                0.42 * s,
                0.7 * s,
                0xf59e0b
              );
              // Classical marble architrave beam
              giftIdx = pushInst(
                this.mapStyleGiftPool,
                giftIdx,
                128,
                rawX,
                3.5 * s,
                rawZ,
                0,
                -ang,
                0,
                3.65 * s,
                0.52 * s,
                0.98 * s,
                0xf5ecd9
              );
              // Floating royal gold octahedron in the center of the arch
              starIdx = pushInst(
                this.mapStyleStarPool,
                starIdx,
                80,
                rawX,
                1.95 * s + Math.sin(timeSec * 1.6 + seedIdx) * 0.22,
                rawZ,
                0.2,
                timeSec * 1.2 + seedIdx,
                0,
                1.35 * s,
                1.35 * s,
                1.35 * s,
                0xfacc15
              );
            } else if (variant < 0.78) {
              // Primary B: Royal Gilded Obelisk with golden pyramidion cap & floor seal
              groundIdx = pushInst(
                this.mapStyleGroundPool,
                groundIdx,
                120,
                rawX,
                0.04,
                rawZ,
                0,
                ang,
                0,
                2.0 * s,
                1,
                2.0 * s,
                0xf59e0b
              );
              giftIdx = pushInst(
                this.mapStyleGiftPool,
                giftIdx,
                128,
                rawX,
                0.32 * s,
                rawZ,
                0,
                ang,
                0,
                1.65 * s,
                0.74 * s,
                1.65 * s,
                0xe7d8b9
              );
              giftIdx = pushInst(
                this.mapStyleGiftPool,
                giftIdx,
                128,
                rawX,
                2.05 * s,
                rawZ,
                0,
                ang,
                0,
                0.86 * s,
                3.45 * s,
                0.86 * s,
                0xfaf6ee
              );
              ribIdx = pushInst(
                this.mapStyleRibbonPool,
                ribIdx,
                220,
                rawX,
                2.08 * s,
                rawZ,
                0,
                ang,
                0,
                0.92 * s,
                3.2 * s,
                0.75 * s,
                0xfde047
              );
              topIdx = pushInst(
                this.mapStyleTopPool,
                topIdx,
                64,
                rawX,
                3.98 * s,
                rawZ,
                0,
                ang + Math.PI * 0.25,
                0,
                0.78 * s,
                0.68 * s,
                0.78 * s,
                0xf59e0b
              );
            } else {
              // Secondary: Celestial Golden Astrolabe Pedestal
              colIdx = pushInst(
                this.mapStyleColumnPool,
                colIdx,
                160,
                rawX,
                0.68 * s,
                rawZ,
                0,
                0,
                0,
                0.82 * s,
                0.62 * s,
                0.82 * s,
                0xe7d8b9
              );
              const cy = 2.35 * s + Math.sin(timeSec * 1.4 + seedIdx) * 0.14;
              ringIdx = pushInst(
                this.mapStyleRingPool,
                ringIdx,
                110,
                rawX,
                cy,
                rawZ,
                timeSec * 0.65 + seedIdx,
                timeSec * 0.9,
                0.3,
                0.95 * s,
                0.95 * s,
                0.95 * s,
                0xfacc15
              );
              ringIdx = pushInst(
                this.mapStyleRingPool,
                ringIdx,
                110,
                rawX,
                cy,
                rawZ,
                -timeSec * 0.5,
                timeSec * 0.75 + 1.2,
                1.1,
                0.72 * s,
                0.72 * s,
                0.72 * s,
                0xf59e0b
              );
              ornIdx = pushInst(
                this.mapStyleOrnamentPool,
                ornIdx,
                160,
                rawX,
                cy,
                rawZ,
                0,
                0,
                0,
                1.45 * s,
                1.45 * s,
                1.45 * s,
                0xfffbeb
              );
            }
          } else if (kind === 'toxic') {
            if (variant < 0.5) {
              // Primary A: Bioluminescent Giant Mushroom Spore Cluster
              groundIdx = pushInst(
                this.mapStyleGroundPool,
                groundIdx,
                120,
                rawX,
                0.04,
                rawZ,
                0,
                ang,
                0,
                2.25 * s,
                1,
                2.25 * s,
                0x84cc16
              );
              // Main giant mushroom
              colIdx = pushInst(
                this.mapStyleColumnPool,
                colIdx,
                160,
                rawX,
                1.18 * s,
                rawZ,
                0.12,
                ang,
                -0.08,
                0.58 * s,
                1.12 * s,
                0.58 * s,
                0x3f6212
              );
              canopyIdx = pushInst(
                this.mapStyleCanopyPool,
                canopyIdx,
                160,
                rawX + 0.1 * s,
                2.45 * s,
                rawZ,
                0,
                ang,
                0,
                1.55 * s,
                0.62 * s,
                1.55 * s,
                0x84cc16
              );
              // Companion smaller mushroom
              const mx = rawX + Math.cos(ang + 1.4) * 1.25 * s;
              const mz = rawZ + Math.sin(ang + 1.4) * 1.25 * s;
              colIdx = pushInst(
                this.mapStyleColumnPool,
                colIdx,
                160,
                mx,
                0.68 * s,
                mz,
                -0.16,
                ang + 1.4,
                0.14,
                0.38 * s,
                0.65 * s,
                0.38 * s,
                0x365314
              );
              canopyIdx = pushInst(
                this.mapStyleCanopyPool,
                canopyIdx,
                160,
                mx,
                1.42 * s,
                mz,
                0,
                ang + 0.9,
                0,
                0.96 * s,
                0.44 * s,
                0.96 * s,
                0x22c55e
              );
              // Glowing lime spore orbs bobbing beneath cap
              for (let b = 0; b < 3; b++) {
                const bAng = ang + b * 2.094 + timeSec * 0.45;
                ornIdx = pushInst(
                  this.mapStyleOrnamentPool,
                  ornIdx,
                  160,
                  rawX + Math.cos(bAng) * 1.15 * s,
                  1.72 * s + Math.sin(timeSec * 2.2 + b + seedIdx) * 0.18,
                  rawZ + Math.sin(bAng) * 1.15 * s,
                  0,
                  0,
                  0,
                  0.95 * s,
                  0.95 * s,
                  0.95 * s,
                  b === 0 ? 0xfef08a : 0xbef264
                );
              }
            } else if (variant < 0.8) {
              // Primary B: Industrial Bio-Containment Mutagen Reactor Vat
              // Heavy steel base cap
              colIdx = pushInst(
                this.mapStyleColumnPool,
                colIdx,
                160,
                rawX,
                0.35 * s,
                rawZ,
                0,
                0,
                0,
                1.55 * s,
                0.32 * s,
                1.55 * s,
                0x1f2937
              );
              // Glowing neon mutagen fluid cylinder
              colIdx = pushInst(
                this.mapStyleColumnPool,
                colIdx,
                160,
                rawX,
                1.75 * s,
                rawZ,
                0,
                timeSec * 0.3,
                0,
                1.18 * s,
                1.1 * s,
                1.18 * s,
                0xa3e635
              );
              // Heavy steel top lid
              colIdx = pushInst(
                this.mapStyleColumnPool,
                colIdx,
                160,
                rawX,
                3.05 * s,
                rawZ,
                0,
                0,
                0,
                1.52 * s,
                0.3 * s,
                1.52 * s,
                0x1f2937
              );
              // Twin containment rings
              ringIdx = pushInst(
                this.mapStyleRingPool,
                ringIdx,
                110,
                rawX,
                1.25 * s,
                rawZ,
                Math.PI * 0.5,
                0,
                0,
                0.76 * s,
                0.76 * s,
                0.85 * s,
                0xfef08a
              );
              ringIdx = pushInst(
                this.mapStyleRingPool,
                ringIdx,
                110,
                rawX,
                2.25 * s,
                rawZ,
                Math.PI * 0.5,
                0,
                0,
                0.76 * s,
                0.76 * s,
                0.85 * s,
                0x4ade80
              );
            } else {
              // Secondary: Toxic Hazard Barrel & Bubbling Mutagen Puddle
              groundIdx = pushInst(
                this.mapStyleGroundPool,
                groundIdx,
                120,
                rawX,
                0.04,
                rawZ,
                0,
                ang,
                0,
                1.75 * s,
                1,
                1.75 * s,
                0xa3e635
              );
              colIdx = pushInst(
                this.mapStyleColumnPool,
                colIdx,
                160,
                rawX,
                0.78 * s,
                rawZ,
                0.14,
                ang,
                0.1,
                0.92 * s,
                0.72 * s,
                0.92 * s,
                0x1f2937
              );
              ringIdx = pushInst(
                this.mapStyleRingPool,
                ringIdx,
                110,
                rawX,
                0.82 * s,
                rawZ,
                Math.PI * 0.5 + 0.14,
                0,
                0.1,
                0.48 * s,
                0.48 * s,
                0.7 * s,
                0xa3e635
              );
              const bubPhase = (timeSec * 0.8 + u3) % 1;
              ornIdx = pushInst(
                this.mapStyleOrnamentPool,
                ornIdx,
                160,
                rawX + Math.cos(ang) * 0.72 * s,
                0.32 + bubPhase * 1.5 * s,
                rawZ + Math.sin(ang) * 0.72 * s,
                0,
                0,
                0,
                (1 - bubPhase * 0.5) * 1.1 * s,
                (1 - bubPhase * 0.5) * 1.1 * s,
                (1 - bubPhase * 0.5) * 1.1 * s,
                0xd9f99d
              );
            }
          } else if (kind === 'blueprint') {
            if (variant < 0.48) {
              // Primary A: Architectural Armillary Gyroscope + Crisp White Floor Reticle & Crosshair
              groundIdx = pushInst(
                this.mapStyleGroundPool,
                groundIdx,
                120,
                rawX,
                0.04,
                rawZ,
                0,
                0,
                0,
                2.55 * s,
                1,
                2.55 * s,
                0xffffff
              );
              groundIdx = pushInst(
                this.mapStyleGroundPool,
                groundIdx,
                120,
                rawX,
                0.045,
                rawZ,
                0,
                0,
                0,
                1.45 * s,
                1,
                1.45 * s,
                0x93c5fd
              );
              // Floor technical crosshair axes
              ribIdx = pushInst(
                this.mapStyleRibbonPool,
                ribIdx,
                220,
                rawX,
                0.06,
                rawZ,
                0,
                0,
                0,
                4.8 * s,
                0.04,
                0.42 * s,
                0xffffff
              );
              ribIdx = pushInst(
                this.mapStyleRibbonPool,
                ribIdx,
                220,
                rawX,
                0.06,
                rawZ,
                0,
                Math.PI * 0.5,
                0,
                4.8 * s,
                0.04,
                0.42 * s,
                0xffffff
              );
              // Suspended orthogonal CAD gyroscope rings
              const gy = 2.45 * s + Math.sin(timeSec * 1.3 + seedIdx) * 0.16;
              ringIdx = pushInst(
                this.mapStyleRingPool,
                ringIdx,
                110,
                rawX,
                gy,
                rawZ,
                timeSec * 0.55 + seedIdx,
                timeSec * 0.4,
                0,
                1.32 * s,
                1.32 * s,
                0.7 * s,
                0xffffff
              );
              ringIdx = pushInst(
                this.mapStyleRingPool,
                ringIdx,
                110,
                rawX,
                gy,
                rawZ,
                Math.PI * 0.5,
                timeSec * 0.7 + seedIdx,
                0.45,
                0.92 * s,
                0.92 * s,
                0.65 * s,
                0x93c5fd
              );
              starIdx = pushInst(
                this.mapStyleStarPool,
                starIdx,
                80,
                rawX,
                gy,
                rawZ,
                0,
                timeSec * 1.4,
                0,
                1.1 * s,
                1.1 * s,
                1.1 * s,
                0xffffff
              );
            } else if (variant < 0.8) {
              // Primary B: Technical Isometric CAD Block with White Dimension Rails & Ruler Ticks
              giftIdx = pushInst(
                this.mapStyleGiftPool,
                giftIdx,
                128,
                rawX,
                1.25 * s,
                rawZ,
                0,
                0,
                0,
                1.85 * s,
                2.92 * s,
                1.85 * s,
                0x1e40af
              );
              // Crisp white drafting edge rails along top & vertical axis
              ribIdx = pushInst(
                this.mapStyleRibbonPool,
                ribIdx,
                220,
                rawX,
                2.54 * s,
                rawZ,
                0,
                0,
                0,
                2.3 * s,
                0.08,
                0.48 * s,
                0xffffff
              );
              ribIdx = pushInst(
                this.mapStyleRibbonPool,
                ribIdx,
                220,
                rawX,
                2.54 * s,
                rawZ,
                0,
                Math.PI * 0.5,
                0,
                2.3 * s,
                0.08,
                0.48 * s,
                0xffffff
              );
              ribIdx = pushInst(
                this.mapStyleRibbonPool,
                ribIdx,
                220,
                rawX + 1.32 * s,
                1.45 * s,
                rawZ,
                0,
                0,
                0,
                0.08,
                3.2 * s,
                0.42 * s,
                0x93c5fd
              );
              ornIdx = pushInst(
                this.mapStyleOrnamentPool,
                ornIdx,
                160,
                rawX,
                3.45 * s + Math.sin(timeSec * 1.8 + seedIdx) * 0.14,
                rawZ,
                0,
                0,
                0,
                1.15 * s,
                1.15 * s,
                1.15 * s,
                0x38bdf8
              );
            } else {
              // Secondary: Technical Floor Drafting Crosshair & Altitude Beacon Pin
              groundIdx = pushInst(
                this.mapStyleGroundPool,
                groundIdx,
                120,
                rawX,
                0.04,
                rawZ,
                0,
                0,
                0,
                1.95 * s,
                1,
                1.95 * s,
                0xffffff
              );
              ribIdx = pushInst(
                this.mapStyleRibbonPool,
                ribIdx,
                220,
                rawX,
                0.06,
                rawZ,
                0,
                0,
                0,
                3.4 * s,
                0.04,
                0.35 * s,
                0x93c5fd
              );
              ribIdx = pushInst(
                this.mapStyleRibbonPool,
                ribIdx,
                220,
                rawX,
                0.06,
                rawZ,
                0,
                Math.PI * 0.5,
                0,
                3.4 * s,
                0.04,
                0.35 * s,
                0x93c5fd
              );
              colIdx = pushInst(
                this.mapStyleColumnPool,
                colIdx,
                160,
                rawX,
                1.15 * s,
                rawZ,
                0,
                0,
                0,
                0.1 * s,
                1.05 * s,
                0.1 * s,
                0xffffff
              );
              ornIdx = pushInst(
                this.mapStyleOrnamentPool,
                ornIdx,
                160,
                rawX,
                2.38 * s,
                rawZ,
                0,
                0,
                0,
                0.95 * s,
                0.95 * s,
                0.95 * s,
                0xffffff
              );
            }
          }
        }
      }
    }

    this.syncInstancedMesh(this.mapStyleBasePool, baseIdx, true);
    this.syncInstancedMesh(this.mapStyleMidPool, midIdx, true);
    this.syncInstancedMesh(this.mapStyleTopPool, topIdx, true);
    this.syncInstancedMesh(this.mapStyleGiftPool, giftIdx, true);
    this.syncInstancedMesh(this.mapStyleRibbonPool, ribIdx, true);
    this.syncInstancedMesh(this.mapStyleStarPool, starIdx, true);
    this.syncInstancedMesh(this.mapStyleOrnamentPool, ornIdx, true);
    this.syncInstancedMesh(this.mapStyleColumnPool, colIdx, true);
    this.syncInstancedMesh(this.mapStyleCrystalPool, crysIdx, true);
    this.syncInstancedMesh(this.mapStyleRingPool, 0, false);
    this.syncInstancedMesh(this.mapStyleCanopyPool, canopyIdx, true);
    this.syncInstancedMesh(this.mapStyleGroundPool, 0, false);
    }

    // Themed drifting ambient particles wrapped smoothly in world space around the player
    const kind = style.decorKind;
    const isXmas = kind === 'christmas';
    const isSakura = kind === 'sakura';
    const isAurora = kind === 'aurora';
    const isEmber = kind === 'ember';
    const isSynth = kind === 'synthwave';
    const isGilded = kind === 'gilded';
    const isToxic = kind === 'toxic';
    const isBlueprint = kind === 'blueprint';

    const ambCount =
      this.qualityPreset === 'ultra_low'
        ? 36
        : this.qualityPreset === 'low'
          ? 54
          : this.qualityPreset === 'medium'
            ? this.isMobileDevice
              ? 64
              : 100
            : this.isMobileDevice
              ? 80
              : 130;
    const ambSpan = 52;
    const ambHalf = ambSpan * 0.5;
    const falling = isXmas || isSakura;
    const ambColorKey = `${style.id}:${ambCount}`;
    const updateAmbColors = ambColorKey !== this.mapStyleAmbientColorStyleId;
    if (updateAmbColors) {
      this.mapStyleAmbientColorStyleId = ambColorKey;
    }
    for (let i = 0; i < ambCount; i++) {
      const speed = isXmas
        ? 0.16 + (i % 5) * 0.04
        : isEmber
          ? 0.3 + (i % 6) * 0.05
          : isSynth
            ? 0.24 + (i % 4) * 0.04
            : 0.13 + (i % 5) * 0.03;
      const phase = (timeSec * speed + i * 0.173) % 1;
      const py = falling ? 14.5 * (1 - phase) + 0.3 : 0.4 + phase * 12.5;
      const driftAmp = isBlueprint ? 0.25 : isSynth ? 0.35 : isSakura ? 2.4 : 1.6;
      const driftX = Math.sin(timeSec * (0.9 + (i % 4) * 0.25) + i) * driftAmp;
      const driftZ = Math.cos(timeSec * (0.8 + (i % 3) * 0.3) + i * 0.7) * driftAmp;
      const wx = ((((i * 19.37 + driftX - centerX + ambHalf) % ambSpan) + ambSpan) % ambSpan) - ambHalf + centerX;
      const wz = ((((i * 29.71 + driftZ - centerZ + ambHalf) % ambSpan) + ambSpan) % ambSpan) - ambHalf + centerZ;
      const ps = isXmas ? 0.75 + (i % 4) * 0.24 : 0.65 + (i % 3) * 0.26;
      _pos.set(wx, py, wz);
      _euler.set(
        isSynth || isBlueprint ? 0 : timeSec * 0.8 + i,
        timeSec * 1.2 + i,
        isSakura ? Math.sin(timeSec * 2 + i) * 0.8 : 0
      );
      _quat.setFromEuler(_euler);
      if (isSakura) {
        _scale.set(ps * 1.5, ps * 0.28, ps * 1.15);
      } else if (isSynth) {
        _scale.set(ps * 0.45, ps * 2.2, ps * 0.45);
      } else if (isGilded) {
        _scale.set(ps * 1.25, ps * 0.22, ps * 1.25);
      } else if (isBlueprint) {
        _scale.set(ps * 1.4, ps * 0.25, ps * 0.25);
      } else {
        _scale.set(ps, ps, ps);
      }
      _mat4.compose(_pos, _quat, _scale);
      this.mapStyleAmbientPool.setMatrixAt(i, _mat4);
      if (updateAmbColors) {
        const colHex =
          isXmas && i % 9 === 0
            ? 0xdbeafe
            : isSakura
              ? i % 3 === 0
                ? 0xfce7f3
                : i % 3 === 1
                  ? 0xf472b6
                  : 0xf9a8d4
              : isAurora
                ? i % 3 === 0
                  ? 0x34d399
                  : i % 3 === 1
                    ? 0x67e8f9
                    : 0xe0f2fe
                : isEmber
                  ? i % 3 === 0
                    ? 0xfacc15
                    : i % 3 === 1
                      ? 0xf97316
                      : 0xef4444
                  : isSynth
                    ? i % 2 === 0
                      ? 0x22d3ee
                      : 0xec4899
                    : isToxic
                      ? i % 3 === 0
                        ? 0xfef08a
                        : 0xbef264
                      : isBlueprint && i % 3 === 0
                        ? 0xffffff
                        : style.ambientParticleHex;
        this.mapStyleAmbientPool.setColorAt(i, this._atmoColorA.setHex(colHex));
      }
    }
    this.syncInstancedMesh(this.mapStyleAmbientPool, ambCount, updateAmbColors);
  }

  public setDynamicResolutionScale(scale: number): void {
    const clamped = Math.max(0.50, Math.min(1.0, scale));
    if (Math.abs(clamped - this.dynamicResScale) < 0.005) return;
    this.dynamicResScale = clamped;
    this.targetDpr = this.computeEffectiveDpr();
  }

  private customResScale = 1.5;

  public setResolutionScale(scale: number): void {
    this.customResScale = Math.max(1.0, Math.min(3.0, scale));
    this.targetDpr = this.computeEffectiveDpr();
    this.smoothDpr = this.targetDpr;
    this.applyCanvasDprForCurrentFrame(this.targetDpr);
  }

  public getDynamicResolutionScale(): number {
    return this.dynamicResScale;
  }

  private computeEffectiveDpr(): number {
    const hardCap = 3.0;
    const presetCap = Math.min(
      hardCap,
      this.isMobileDevice ? this.qualityConfig.maxDprMobile : this.qualityConfig.maxDprDesktop
    );
    const base =
      this.isSoftwareGl || this.safeMode
        ? 1.0
        : Math.min(this.customResScale, presetCap);
    return Math.max(0.75, base * this.dynamicResScale);
  }

  private computeOverlayDpr(dpr: number): number {
    return Math.max(1.0, Math.min(2.0, dpr));
  }

  private computePostDpr(dpr: number): number {
    return Math.max(0.75, dpr);
  }

  public getGraphicsQuality(): GraphicsQualityPreset {
    return this.qualityPreset;
  }

  public setGraphicsQuality(preset: GraphicsQualityPreset, immediate = true): void {
    const cfg = GRAPHICS_QUALITY_CONFIGS[preset];
    this.qualityPreset = preset;
    this.qualityConfig = cfg;
    this.targetDpr = this.computeEffectiveDpr();

    // Only enable shadowMap lazily if user manually upgrades from a no-shadow boot preset;
    // never toggle shadowMap.enabled off mid-session (avoids jarring multi-frame shader recompilation flash),
    // instead immediately zero shadow intensity and pause shadow map rendering when shadows are off.
    const shadowsOn = !this.safeMode && !this.isSoftwareGl && cfg.shadowsEnabled;
    if (shadowsOn && !this.renderer.shadowMap.enabled) {
      this.renderer.shadowMap.enabled = true;
      this.keyLight.castShadow = true;
      const shadowSize = this.isMobileDevice ? Math.min(512, cfg.shadowMapSize) : cfg.shadowMapSize;
      this.keyLight.shadow.mapSize.set(shadowSize, shadowSize);
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.needsUpdate = true;
    }

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const targetAniso = Math.min(cfg.floorAnisotropy, maxAniso);
    if (this.floorTex.anisotropy !== targetAniso) {
      this.floorTex.anisotropy = targetAniso;
      this.floorTex.needsUpdate = true;
    }

    this.fogOverlayMat.uniforms.uLowQuality.value = cfg.fogLowOctave ? 1.0 : 0.0;
    if (this.bakedFogNoiseTex) {
      this.fogOverlayMat.uniforms.tFogNoise.value = this.bakedFogNoiseTex;
      this.fogOverlayMat.uniforms.uUseBakedFog.value = cfg.bakedFogNoise ? 1.0 : 0.0;
    }
    if (this.flareShaderMat && this.bakedFlareTex) {
      this.flareShaderMat.uniforms.tBakedFlare.value = this.bakedFlareTex;
      this.flareShaderMat.uniforms.uUseBaked.value = cfg.bakedOpticalFlares ? 1.0 : 0.0;
    }
    this.floorHoleUniforms.uFloorDetail.value = !cfg.simpleFloorShader ? 1 : 0;
    this.plinthCacheDirty = true;
    this.mapStyleDecorLastCellKey = '';

    if (immediate) {
      this.smoothDpr = this.targetDpr;
      this.dprStepCooldown = 0;
      this.applyCanvasDprForCurrentFrame(this.smoothDpr);
      this.smoothShadowFactor = shadowsOn ? 1 : 0;
      if (this.renderer.shadowMap.enabled) {
        this.keyLight.shadow.intensity = this.smoothShadowFactor;
        this.renderer.shadowMap.autoUpdate = false;
        this.renderer.shadowMap.needsUpdate = shadowsOn;
      }
      this.smoothFogQualityFactor = cfg.fogOverlayAllArenas || this.currentArenaId === 'fog_desert' ? 1 : 0;
      this.smoothAstigmatismFactor = cfg.postProcessing && cfg.astigmatism ? 1 : 0;
      this.smoothEnemyOutlineFactor = cfg.enemyOutlines ? 1 : 0;
      this.smoothShardOutlineFactor = cfg.shardOutlines ? 1 : 0;
    }
  }

  private applyCanvasDprForCurrentFrame(dpr: number): void {
    const { w, h } = this.getEffectiveViewportSize();
    if (Math.abs(this.renderer.getPixelRatio() - dpr) > 0.002) {
      const nextW = Math.max(1, Math.floor(w * dpr));
      const nextH = Math.max(1, Math.floor(h * dpr));
      this.renderer.setPixelRatio(dpr);
      if (this.renderer.domElement.width !== nextW || this.renderer.domElement.height !== nextH) {
        this.renderer.setSize(w, h, false);
      }
      const overlayDpr = this.computeOverlayDpr(dpr);
      const nextOw = Math.max(1, Math.floor(w * overlayDpr));
      const nextOh = Math.max(1, Math.floor(h * overlayDpr));
      if (this.overlayCanvas.width !== nextOw || this.overlayCanvas.height !== nextOh) {
        this.overlayCanvas.width = nextOw;
        this.overlayCanvas.height = nextOh;
        this.overlayDirty = false;
        this.overlayCanvas.style.display = 'none';
      }
      if (this.rtScene && this.postMat) {
        const postDpr = this.computePostDpr(dpr);
        const nextPw = Math.max(1, Math.floor(w * postDpr));
        const nextPh = Math.max(1, Math.floor(h * postDpr));
        if (this.rtScene.width !== nextPw || this.rtScene.height !== nextPh) {
          this.rtScene.setSize(nextPw, nextPh);
        }
        this.postMat.uniforms.uAspect.value = w / h;
      }
    }
  }

  private advanceQualitySmoothing(dt: number, arenaId: SpawnArenaId): void {
    const nowWall = typeof performance !== 'undefined' ? performance.now() : 0;
    let wallDt = dt;
    if (wallDt <= 0 && nowWall > 0) {
      wallDt = this.lastSmoothingWallMs > 0 ? (nowWall - this.lastSmoothingWallMs) * 0.001 : 0.016;
    }
    if (nowWall > 0) this.lastSmoothingWallMs = nowWall;
    const safeDt = wallDt > 0 ? Math.min(0.05, wallDt) : 0;
    this.targetDpr = this.computeEffectiveDpr();

    // Gently step pixel ratio in small imperceptible increments during auto dynamic scaling
    if (Math.abs(this.smoothDpr - this.targetDpr) > 0.005) {
      this.dprStepCooldown -= safeDt;
      if (this.dprStepCooldown <= 0) {
        const diff = this.targetDpr - this.smoothDpr;
        if (Math.abs(diff) <= 0.12) {
          this.smoothDpr = this.targetDpr;
        } else {
          this.smoothDpr += Math.sign(diff) * 0.12;
        }
        this.dprStepCooldown = 0.14;
        this.applyCanvasDprForCurrentFrame(this.smoothDpr);
      }
    }

    const cfg = this.qualityConfig;
    const dampSlow = safeDt > 0 ? 1 - Math.exp(-safeDt * 4.5) : 0;
    const dampMed = safeDt > 0 ? 1 - Math.exp(-safeDt * 5.5) : 0;

    // 1. Smooth shadow fade (pauses shadowMap updates at 0 -> zero GPU shadow pass cost, zero shader recompile!)
    const targetShadow = !this.isSoftwareGl && cfg.shadowsEnabled ? 1 : 0;
    if (safeDt > 0) {
      this.smoothShadowFactor += (targetShadow - this.smoothShadowFactor) * dampSlow;
      if (Math.abs(this.smoothShadowFactor - targetShadow) < 0.01) {
        this.smoothShadowFactor = targetShadow;
      }
    }
    if (this.renderer.shadowMap.enabled) {
      this.keyLight.shadow.intensity = this.smoothShadowFactor;
      const shouldRenderShadows = this.smoothShadowFactor > 0.015;
      this.renderer.shadowMap.autoUpdate = false;
      if (shouldRenderShadows) {
        this.shadowSkipCounter++;
        const dCam = Math.hypot(
          this.camFocusX - this.lastShadowCamX,
          this.camFocusZ - this.lastShadowCamZ
        );
        // Lossless optimization: skip redundant shadow map renders when the camera barely moved
        const shouldRefreshNow =
          dCam > 0.14 || this.shadowSkipCounter % 6 === 0;
        if (shouldRefreshNow) {
          this.renderer.shadowMap.needsUpdate = true;
          this.lastShadowCamX = this.camFocusX;
          this.lastShadowCamZ = this.camFocusZ;
        }
      } else {
        this.renderer.shadowMap.needsUpdate = false;
      }
    }

    // 2. Smooth Perlin fog overlay fade
    const targetFogQ = cfg.fogOverlayAllArenas || arenaId === 'fog_desert' ? 1 : 0;
    if (safeDt > 0) {
      this.smoothFogQualityFactor += (targetFogQ - this.smoothFogQualityFactor) * dampSlow;
      if (Math.abs(this.smoothFogQualityFactor - targetFogQ) < 0.01) {
        this.smoothFogQualityFactor = targetFogQ;
      }
    }
    this.fogOverlayMat.uniforms.uLowQuality.value = cfg.fogLowOctave ? 1.0 : 0.0;
    this.fogOverlayMesh.visible =
      this.smoothFogQualityFactor > 0.015 &&
      (this.fogOverlayMat.uniforms.uFogReveal.value > 0.002 ||
        this.fogOverlayMat.uniforms.uDensity.value > 0.002);

    // 3. Smooth astigmatism post-effect fade (consistent across desktop and mobile High)
    const targetAstig = cfg.postProcessing && cfg.astigmatism ? 1 : 0;
    if (safeDt > 0) {
      this.smoothAstigmatismFactor += (targetAstig - this.smoothAstigmatismFactor) * dampSlow;
      if (Math.abs(this.smoothAstigmatismFactor - targetAstig) < 0.01) {
        this.smoothAstigmatismFactor = targetAstig;
      }
    }

    // 4. Smooth ink outline dissolve for enemies & shards
    const targetEnemyOut = cfg.enemyOutlines ? 1 : 0;
    const targetShardOut = cfg.shardOutlines ? 1 : 0;
    if (safeDt > 0) {
      this.smoothEnemyOutlineFactor += (targetEnemyOut - this.smoothEnemyOutlineFactor) * dampMed;
      if (Math.abs(this.smoothEnemyOutlineFactor - targetEnemyOut) < 0.01) {
        this.smoothEnemyOutlineFactor = targetEnemyOut;
      }
      this.smoothShardOutlineFactor += (targetShardOut - this.smoothShardOutlineFactor) * dampMed;
      if (Math.abs(this.smoothShardOutlineFactor - targetShardOut) < 0.01) {
        this.smoothShardOutlineFactor = targetShardOut;
      }
    }
  }

  private refreshViewportSizeCache(): { w: number; h: number } {
    const docEl = typeof document !== 'undefined' ? document.documentElement : null;
    const vp = typeof window !== 'undefined' ? window.visualViewport : null;
    const w = Math.max(
      1,
      this.container.clientWidth || 0,
      docEl?.clientWidth || 0,
      typeof window !== 'undefined' ? window.innerWidth : 0
    );
    let h = Math.max(
      1,
      this.container.clientHeight || 0,
      docEl?.clientHeight || 0,
      typeof window !== 'undefined' ? window.innerHeight : 0,
      vp ? Math.round(vp.height) : 0
    );
    if (this.isStandaloneIOS && typeof window !== 'undefined' && window.screen) {
      const isLandscape = window.innerWidth > window.innerHeight;
      const sw = window.screen.width || 0;
      const sh = window.screen.height || 0;
      const expectedW = isLandscape ? Math.max(sw, sh) : Math.min(sw, sh);
      const expectedH = isLandscape ? Math.min(sw, sh) : Math.max(sw, sh);
      if (Math.abs(expectedW - window.innerWidth) <= 6 && expectedH > h && expectedH - h <= 120) {
        h = expectedH;
      }
    }
    this.cachedViewportW = w;
    this.cachedViewportH = h;
    return { w, h };
  }

  private getEffectiveViewportSize(): { w: number; h: number } {
    return { w: this.cachedViewportW, h: this.cachedViewportH };
  }

  public getCachedViewportSize(): { w: number; h: number } {
    return { w: this.cachedViewportW, h: this.cachedViewportH };
  }

  resize(): void {
    if (this.isContextUnavailable()) return;
    const { w, h } = this.refreshViewportSizeCache();
    this.targetDpr = this.computeEffectiveDpr();
    const dpr = this.smoothDpr;
    if (Math.abs(this.renderer.getPixelRatio() - dpr) > 0.002) {
      this.renderer.setPixelRatio(dpr);
    }
    const nextW = Math.max(1, Math.floor(w * dpr));
    const nextH = Math.max(1, Math.floor(h * dpr));
    if (this.renderer.domElement.width !== nextW || this.renderer.domElement.height !== nextH) {
      this.renderer.setSize(w, h, false);
    }
    const overlayDpr = this.computeOverlayDpr(dpr);
    const nextOw = Math.max(1, Math.floor(w * overlayDpr));
    const nextOh = Math.max(1, Math.floor(h * overlayDpr));
    if (this.overlayCanvas.width !== nextOw || this.overlayCanvas.height !== nextOh) {
      this.overlayCanvas.width = nextOw;
      this.overlayCanvas.height = nextOh;
      this.overlayDirty = false;
    }
    if (this.rtScene && this.postMat) {
      const postDpr = this.computePostDpr(dpr);
      const nextPw = Math.max(1, Math.floor(w * postDpr));
      const nextPh = Math.max(1, Math.floor(h * postDpr));
      if (this.rtScene.width !== nextPw || this.rtScene.height !== nextPh) {
        this.rtScene.setSize(nextPw, nextPh);
      }
      this.postMat.uniforms.uAspect.value = w / h;
    }
    this.lastFrustumHalfH = -1;
    this.updateFrustum(18.5);
  }

  private computeGameplayHalfH(): number {
    const { w, h } = this.getEffectiveViewportSize();
    const aspect = w / h;
    const mobileCompensation = aspect < 1.05 ? (1.05 - aspect) * 11.5 : 0;
    const ultrawideBalance = aspect > 2.05 ? Math.min(3.5, (aspect - 2.05) * 2.8) : 0;
    return 18.5 + mobileCompensation + ultrawideBalance;
  }

  private applyFogBlend(rawBlend: number): void {
    const t = Math.max(0, Math.min(1, rawBlend));
    const eased = t * t * (3 - 2 * t);
    const qFog = this.smoothFogQualityFactor;
    this.fogOverlayMat.uniforms.uDensity.value = this.targetFogDensity * eased * qFog;
    this.fogOverlayMat.uniforms.uFogReveal.value = eased * qFog;
    if (this.scene.fog instanceof THREE.Fog) {
      const clearNear = 135;
      const clearFar = 230;
      this.scene.fog.near = clearNear + (this.targetFogNear - clearNear) * eased;
      this.scene.fog.far = clearFar + (this.targetFogFar - clearFar) * eased;
    }
  }

  private applyAtmosphericEventVisuals(engine: MonolithEngine): void {
    const kind = engine.atmosphericEventKind;
    const blend = kind ? engine.atmosphericEventBlend : 0;

    if (!kind || blend <= 0.001) {
      if (this.hadAtmosphericEvent) {
        this.hadAtmosphericEvent = false;
        this.hemiLight.color.setHex(this.baseHemiHex);
        this.hemiLight.groundColor.setHex(this.baseHemiGroundHex);
        this.hemiLight.intensity = this.baseHemiIntensity;
        this.keyLight.intensity = this.baseKeyIntensity;
        if (this.scene.background instanceof THREE.Color) {
          this.scene.background.setHex(this.baseFogBgHex);
        }
        if (this.scene.fog instanceof THREE.Fog) {
          this.scene.fog.color.setHex(this.baseFogBgHex);
        }
        this.fogOverlayMat.uniforms.uFogColor.value.setHex(this.baseFogOverlayHex);
        this.applyFogBlend(this.fogBlend);
      }
      if (this.katnysHeartPool && this.katnysHeartPool.count > 0) {
        this.katnysHeartPool.count = 0;
      }
      return;
    }

    this.hadAtmosphericEvent = true;
    const eased = blend * blend * (3 - 2 * blend);

    if (kind === 'fog') {
      // Soft atmospheric mist keeping a wide clear halo around the player & capped opacity
      this._atmoColorA.setHex(this.baseFogBgHex);
      this._atmoColorB.setHex(this.currentArenaId === 'abyss' ? 0x263147 : 0xdce2e8);
      this._atmoColorA.lerp(this._atmoColorB, eased * 0.36);
      if (this.scene.background instanceof THREE.Color) {
        this.scene.background.copy(this._atmoColorA);
      }
      if (this.scene.fog instanceof THREE.Fog) {
        this.scene.fog.color.copy(this._atmoColorA);
        this.scene.fog.near = this.targetFogNear + (54 - this.targetFogNear) * eased;
        this.scene.fog.far = this.targetFogFar + (136 - this.targetFogFar) * eased;
      }
      this.fogOverlayMesh.visible = true;
      this.fogOverlayMat.uniforms.uFogColor.value.copy(this._atmoColorA);
      this.fogOverlayMat.uniforms.uDensity.value = Math.min(0.46, this.targetFogDensity + 0.22 * eased);
      this.fogOverlayMat.uniforms.uFogReveal.value = Math.max(this.smoothFogQualityFactor, 0.65 * eased);
      this.hemiLight.color.setHex(this.baseHemiHex);
      this.hemiLight.groundColor.setHex(this.baseHemiGroundHex);
      this.hemiLight.intensity = this.baseHemiIntensity * (1 + 0.04 * eased);
      this.keyLight.intensity = this.baseKeyIntensity * (1 - 0.1 * eased);
    } else if (kind === 'eclipse') {
      // High-contrast silver-indigo solar eclipse — glowing weapons & XP shards pop vividly
      this._atmoColorA.setHex(this.baseFogBgHex);
      this._atmoColorB.setHex(0x1f2538);
      this._atmoColorA.lerp(this._atmoColorB, eased * 0.68);
      if (this.scene.background instanceof THREE.Color) {
        this.scene.background.copy(this._atmoColorA);
      }
      if (this.scene.fog instanceof THREE.Fog) {
        this.scene.fog.color.copy(this._atmoColorA);
        this.scene.fog.near = this.targetFogNear + (52 - this.targetFogNear) * eased;
        this.scene.fog.far = this.targetFogFar + (132 - this.targetFogFar) * eased;
      }
      this.fogOverlayMat.uniforms.uFogColor.value.copy(this._atmoColorA);
      this._atmoColorA.setHex(this.baseHemiHex);
      this._atmoColorB.setHex(0x8fa7d6);
      this.hemiLight.color.copy(this._atmoColorA).lerp(this._atmoColorB, eased * 0.72);
      this._atmoColorA.setHex(this.baseHemiGroundHex);
      this._atmoColorB.setHex(0x21273b);
      this.hemiLight.groundColor.copy(this._atmoColorA).lerp(this._atmoColorB, eased * 0.78);
      this.hemiLight.intensity = this.baseHemiIntensity * (1 - 0.34 * eased);
      this.keyLight.intensity = this.baseKeyIntensity * (1 - 0.56 * eased);
    } else if (kind === 'sand_gust') {
      // Warm ochre desert wind gust
      this._atmoColorA.setHex(this.baseFogBgHex);
      this._atmoColorB.setHex(0xd6b478);
      this._atmoColorA.lerp(this._atmoColorB, eased * 0.56);
      if (this.scene.background instanceof THREE.Color) {
        this.scene.background.copy(this._atmoColorA);
      }
      if (this.scene.fog instanceof THREE.Fog) {
        this.scene.fog.color.copy(this._atmoColorA);
        this.scene.fog.near = this.targetFogNear + (44 - this.targetFogNear) * eased;
        this.scene.fog.far = this.targetFogFar + (116 - this.targetFogFar) * eased;
      }
      this.fogOverlayMesh.visible = true;
      this.fogOverlayMat.uniforms.uFogColor.value.copy(this._atmoColorA);
      this.fogOverlayMat.uniforms.uDensity.value = Math.min(0.92, this.targetFogDensity + 0.34 * eased);
      this._atmoColorA.setHex(this.baseHemiHex);
      this._atmoColorB.setHex(0xf6d594);
      this.hemiLight.color.copy(this._atmoColorA).lerp(this._atmoColorB, eased * 0.55);
      this.hemiLight.groundColor.setHex(this.baseHemiGroundHex);
      this.hemiLight.intensity = this.baseHemiIntensity * (1 + 0.14 * eased);
      this.keyLight.intensity = this.baseKeyIntensity * (1 + 0.12 * eased);
    } else if (kind === 'pillar_resonance') {
      // Resonant golden-brass aura radiating from the colossal columns
      this._atmoColorA.setHex(this.baseFogBgHex);
      this._atmoColorB.setHex(0xf3d48c);
      this._atmoColorA.lerp(this._atmoColorB, eased * 0.42);
      if (this.scene.background instanceof THREE.Color) {
        this.scene.background.copy(this._atmoColorA);
      }
      if (this.scene.fog instanceof THREE.Fog) {
        this.scene.fog.color.copy(this._atmoColorA);
        this.scene.fog.near = this.targetFogNear + (54 - this.targetFogNear) * eased;
        this.scene.fog.far = this.targetFogFar + (140 - this.targetFogFar) * eased;
      }
      this.fogOverlayMat.uniforms.uFogColor.value.copy(this._atmoColorA);
      this._atmoColorA.setHex(this.baseHemiHex);
      this._atmoColorB.setHex(0xffe6a3);
      this.hemiLight.color.copy(this._atmoColorA).lerp(this._atmoColorB, eased * 0.62);
      this.hemiLight.groundColor.setHex(this.baseHemiGroundHex);
      this.hemiLight.intensity = this.baseHemiIntensity * (1 + 0.22 * eased);
      this.keyLight.intensity = this.baseKeyIntensity * (1 + 0.18 * eased);
    } else if (kind === 'abyss_surge') {
      // Deep bioluminescent cyan-slate surge
      this._atmoColorA.setHex(this.baseFogBgHex);
      this._atmoColorB.setHex(0x1b3a4b);
      this._atmoColorA.lerp(this._atmoColorB, eased * 0.64);
      if (this.scene.background instanceof THREE.Color) {
        this.scene.background.copy(this._atmoColorA);
      }
      if (this.scene.fog instanceof THREE.Fog) {
        this.scene.fog.color.copy(this._atmoColorA);
        this.scene.fog.near = this.targetFogNear + (48 - this.targetFogNear) * eased;
        this.scene.fog.far = this.targetFogFar + (126 - this.targetFogFar) * eased;
      }
      this.fogOverlayMat.uniforms.uFogColor.value.copy(this._atmoColorA);
      this._atmoColorA.setHex(this.baseHemiHex);
      this._atmoColorB.setHex(0x5eead4);
      this.hemiLight.color.copy(this._atmoColorA).lerp(this._atmoColorB, eased * 0.66);
      this.hemiLight.groundColor.setHex(this.baseHemiGroundHex);
      this.hemiLight.intensity = this.baseHemiIntensity * (1 + 0.12 * eased);
      this.keyLight.intensity = this.baseKeyIntensity * (1 - 0.18 * eased);
    } else if (kind === 'void_tides') {
      // Indigo-violet astral tidal shift
      this._atmoColorA.setHex(this.baseFogBgHex);
      this._atmoColorB.setHex(0x2e1f4d);
      this._atmoColorA.lerp(this._atmoColorB, eased * 0.58);
      if (this.scene.background instanceof THREE.Color) {
        this.scene.background.copy(this._atmoColorA);
      }
      if (this.scene.fog instanceof THREE.Fog) {
        this.scene.fog.color.copy(this._atmoColorA);
        this.scene.fog.near = this.targetFogNear + (50 - this.targetFogNear) * eased;
        this.scene.fog.far = this.targetFogFar + (130 - this.targetFogFar) * eased;
      }
      this.fogOverlayMat.uniforms.uFogColor.value.copy(this._atmoColorA);
      this._atmoColorA.setHex(this.baseHemiHex);
      this._atmoColorB.setHex(0xa78bfa);
      this.hemiLight.color.copy(this._atmoColorA).lerp(this._atmoColorB, eased * 0.6);
      this.hemiLight.groundColor.setHex(this.baseHemiGroundHex);
      this.hemiLight.intensity = this.baseHemiIntensity * (1 + 0.08 * eased);
      this.keyLight.intensity = this.baseKeyIntensity * (1 - 0.14 * eased);
    } else if (kind === 'chrono_drift') {
      // Gilded twilight gold-blue temporal drift
      this._atmoColorA.setHex(this.baseFogBgHex);
      this._atmoColorB.setHex(0x28304a);
      this._atmoColorA.lerp(this._atmoColorB, eased * 0.56);
      if (this.scene.background instanceof THREE.Color) {
        this.scene.background.copy(this._atmoColorA);
      }
      if (this.scene.fog instanceof THREE.Fog) {
        this.scene.fog.color.copy(this._atmoColorA);
        this.scene.fog.near = this.targetFogNear + (46 - this.targetFogNear) * eased;
        this.scene.fog.far = this.targetFogFar + (128 - this.targetFogFar) * eased;
      }
      this.fogOverlayMat.uniforms.uFogColor.value.copy(this._atmoColorA);
      this._atmoColorA.setHex(this.baseHemiHex);
      this._atmoColorB.setHex(0xfde68a);
      this.hemiLight.color.copy(this._atmoColorA).lerp(this._atmoColorB, eased * 0.58);
      this.hemiLight.groundColor.setHex(this.baseHemiGroundHex);
      this.hemiLight.intensity = this.baseHemiIntensity * (1 + 0.12 * eased);
      this.keyLight.intensity = this.baseKeyIntensity * (1 + 0.1 * eased);
    } else if (kind === 'katnys') {
      // Ultra-rare 1% KATNYS troll love event: everything lovely sakura-pink with hearts everywhere!
      this._atmoColorA.setHex(this.baseFogBgHex);
      this._atmoColorB.setHex(0xffb7d5);
      this._atmoColorA.lerp(this._atmoColorB, eased * 0.85);
      if (this.scene.background instanceof THREE.Color) {
        this.scene.background.copy(this._atmoColorA);
      }
      if (this.scene.fog instanceof THREE.Fog) {
        this.scene.fog.color.copy(this._atmoColorA);
        this.scene.fog.near = this.targetFogNear + (46 - this.targetFogNear) * eased;
        this.scene.fog.far = this.targetFogFar + (128 - this.targetFogFar) * eased;
      }
      this.fogOverlayMesh.visible = true;
      this.fogOverlayMat.uniforms.uFogColor.value.copy(this._atmoColorA);
      this.fogOverlayMat.uniforms.uDensity.value = Math.min(0.88, this.targetFogDensity + 0.22 * eased);
      this._atmoColorA.setHex(this.baseHemiHex);
      this._atmoColorB.setHex(0xff77b7);
      this.hemiLight.color.copy(this._atmoColorA).lerp(this._atmoColorB, eased * 0.78);
      this._atmoColorA.setHex(this.baseHemiGroundHex);
      this._atmoColorB.setHex(0xf472b6);
      this.hemiLight.groundColor.copy(this._atmoColorA).lerp(this._atmoColorB, eased * 0.65);
      this.hemiLight.intensity = this.baseHemiIntensity * (1 + 0.24 * eased);
      this.keyLight.intensity = this.baseKeyIntensity * (1 + 0.14 * eased);
    } else {
      // Prismatic Storm: shifting spectral sky tint + soft ambient flashes on lightning strikes
      const hue = (engine.elapsedSec * 0.075) % 1;
      const flash = engine.atmosphericStormFlash * eased;
      this._atmoColorB.setHSL(hue, 0.34, this.currentArenaId === 'abyss' ? 0.24 : 0.8);
      this._atmoColorA.setHex(this.baseFogBgHex).lerp(this._atmoColorB, eased * 0.36);
      if (this.scene.background instanceof THREE.Color) {
        this.scene.background.copy(this._atmoColorA);
      }
      if (this.scene.fog instanceof THREE.Fog) {
        this.scene.fog.color.copy(this._atmoColorA);
        this.scene.fog.near = this.targetFogNear + (56 - this.targetFogNear) * eased;
        this.scene.fog.far = this.targetFogFar + (142 - this.targetFogFar) * eased;
      }
      this.fogOverlayMat.uniforms.uFogColor.value.copy(this._atmoColorA);
      this._atmoColorB.setHSL((hue + 0.12) % 1, 0.42, 0.88);
      this._atmoColorA.setHex(this.baseHemiHex).lerp(this._atmoColorB, eased * 0.4);
      this.hemiLight.color.copy(this._atmoColorA);
      this.hemiLight.groundColor.setHex(this.baseHemiGroundHex);
      this.hemiLight.intensity = this.baseHemiIntensity * (1 + 0.1 * eased + flash * 0.25);
      this.keyLight.intensity = this.baseKeyIntensity * (1 - 0.06 * eased + flash * 0.38);
    }

    if (kind === 'katnys' && this.katnysHeartPool) {
      const t = engine.elapsedSec;
      const maxH = 260;
      let idx = 0;
      const heartPalette = [0xff4d94, 0xff85b8, 0xffb3d9, 0xf43f5e, 0xffffff];
      const zAxis = this._katnysZAxis;

      // 1) Floating ambient hearts rising & swaying everywhere around the player
      const ambientCount = 84;
      for (let i = 0; i < ambientCount && idx < maxH; i++) {
        const seedA = i * 2.39996323;
        const radius = 3.5 + ((i * 19) % 34);
        const angle = seedA + t * (0.08 + (i % 5) * 0.02);
        const cycle = (t * (0.38 + (i % 7) * 0.06) + i * 0.37) % 1;
        const hx = engine.playerX + Math.cos(angle) * radius + Math.sin(t * 2.1 + i) * 0.8;
        const hy = 0.6 + cycle * 9.5;
        const hz = engine.playerZ + Math.sin(angle) * radius + Math.cos(t * 1.9 + i) * 0.8;
        const pop = Math.sin(cycle * Math.PI);
        const s = (0.55 + (i % 4) * 0.22) * (0.35 + pop * 0.85) * eased;
        _pos.set(hx, hy, hz);
        _quatSpin.setFromAxisAngle(zAxis, Math.sin(t * 2.6 + i) * 0.32);
        _quat.copy(this.camera.quaternion).multiply(_quatSpin);
        _scale.set(s, s, s);
        _mat4.compose(_pos, _quat, _scale);
        this.katnysHeartPool.setMatrixAt(idx, _mat4);
        this._atmoColorA.setHex(heartPalette[i % heartPalette.length]);
        this.katnysHeartPool.setColorAt(idx, this._atmoColorA);
        idx++;
      }

      // 2) Heart halos on kills & shockwave rings
      for (let r = 0; r < engine.rings.length && idx + 6 <= maxH; r++) {
        const ring = engine.rings[r];
        const progress = 1 - Math.max(0, ring.life) / Math.max(0.01, ring.maxLife);
        const haloR = Math.max(0.7, ring.radius + (ring.maxRadius - ring.radius) * progress * 0.72);
        const fade = Math.max(0, 1 - progress);
        const hs = (0.48 + fade * 0.42) * eased;
        _scale.set(hs, hs, hs);
        for (let k = 0; k < 6; k++) {
          const ang = (k / 6) * Math.PI * 2 + progress * 1.4;
          _pos.set(
            ring.x + Math.cos(ang) * haloR,
            0.95 + progress * 1.6,
            ring.z + Math.sin(ang) * haloR
          );
          _mat4.compose(_pos, this.camera.quaternion, _scale);
          this.katnysHeartPool.setMatrixAt(idx, _mat4);
          this._atmoColorA.setHex(k % 2 === 0 ? 0xff3b8d : 0xffc2e2);
          this.katnysHeartPool.setColorAt(idx, this._atmoColorA);
          idx++;
        }
      }

      // 3) Cute orbiting heart halos around active projectiles
      const ps = 0.42 * eased;
      _scale.set(ps, ps, ps);
      for (let p = 0; p < engine.projectiles.length && idx < maxH; p++) {
        const proj = engine.projectiles[p];
        const ang = t * 9.0 + proj.id * 1.7;
        _pos.set(
          proj.x + Math.cos(ang) * 0.45,
          1.15 + Math.sin(ang * 0.7) * 0.25,
          proj.z + Math.sin(ang) * 0.45
        );
        _mat4.compose(_pos, this.camera.quaternion, _scale);
        this.katnysHeartPool.setMatrixAt(idx, _mat4);
        this._atmoColorA.setHex(p % 2 === 0 ? 0xff66b2 : 0xffffff);
        this.katnysHeartPool.setColorAt(idx, this._atmoColorA);
        idx++;
      }

      this.katnysHeartPool.count = idx;
      this.katnysHeartPool.instanceMatrix.needsUpdate = true;
      if (this.katnysHeartPool.instanceColor) {
        this.katnysHeartPool.instanceColor.needsUpdate = true;
      }
    } else if (this.katnysHeartPool && this.katnysHeartPool.count > 0) {
      this.katnysHeartPool.count = 0;
    }
  }

  setCameraMode(mode: DynamicCameraMode): void {
    this.cameraMode = mode;
    if (mode === 'fixed') {
      this.camLeadX = 0;
      this.camLeadZ = 0;
      this.camBossBiasX = 0;
      this.camBossBiasZ = 0;
      this.camBossRevealTimer = 0;
      this.camEventZoomTimer = 0;
      this.camZoomMult = 1.0;
      this.camYawOffset = 0;
      this.camElevOffset = 0;
      this.camRollRad = 0;
      this.camera.up.set(0, 1, 0);
    }
  }

  private resetDynamicCameraRig(): void {
    this.camLeadX = 0;
    this.camLeadZ = 0;
    this.camBossBiasX = 0;
    this.camBossBiasZ = 0;
    this.camBossRevealTimer = 0;
    this.camBossRevealId = -1;
    this.camLastLevel = 1;
    this.camEventZoomTimer = 0;
    this.camZoomMult = 1.0;
    this.camYawOffset = 0;
    this.camElevOffset = 0;
    this.camRollRad = 0;
    this.camImpulseX = 0;
    this.camImpulseY = 0;
    this.camImpulseZ = 0;
    this.camImpulseVx = 0;
    this.camImpulseVy = 0;
    this.camImpulseVz = 0;
    this.camLastObservedShake = 0;
    this.camTrauma = 0;
    this.camSmoothVx = 0;
    this.camSmoothVz = 0;
    this.camRecoilCooldown = 0;
    this.tesseractHeadingInit = false;
    this.camera.up.set(0, 1, 0);
  }

  private syncCameraProjectionBasis(focusX: number, focusY: number, focusZ: number): void {
    this.camFocusX = focusX;
    this.camFocusY = focusY;
    this.camFocusZ = focusZ;
    this._camRightVec.setFromMatrixColumn(this.camera.matrixWorld, 0).normalize();
    this._camUpVec.setFromMatrixColumn(this.camera.matrixWorld, 1).normalize();
    this.camRightX = this._camRightVec.x;
    this.camRightY = this._camRightVec.y;
    this.camRightZ = this._camRightVec.z;
    this.camUpX = this._camUpVec.x;
    this.camUpY = this._camUpVec.y;
    this.camUpZ = this._camUpVec.z;
  }

  screenToGround(clientX: number, clientY: number, out: { x: number; z: number }): boolean {
    if (this.destroyed) return false;
    const rect = this.container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    this._cursorNdc.set(ndcX, ndcY);
    this._cursorRaycaster.setFromCamera(this._cursorNdc, this.camera);
    const dirY = this._cursorRaycaster.ray.direction.y;
    if (Math.abs(dirY) < 1e-4) return false;
    const t = -this._cursorRaycaster.ray.origin.y / dirY;
    const wx = this._cursorRaycaster.ray.origin.x + this._cursorRaycaster.ray.direction.x * t;
    const wz = this._cursorRaycaster.ray.origin.z + this._cursorRaycaster.ray.direction.z * t;
    if (!Number.isFinite(wx) || !Number.isFinite(wz)) return false;
    out.x = wx;
    out.z = wz;
    return true;
  }

  beginSeamlessGameTransition(initialFogBlend = 0): void {
    this.ensureGameplayPoolsReady();
    this.runTimeOffset = this.lastTitleTimeSec;
    this.camX = 0;
    this.camZ = 0;
    this.resetDynamicCameraRig();
    this.syncCameraProjectionBasis(0, 0, 0);
    this.fogBlend = initialFogBlend;
    this.applyFogBlend(initialFogBlend);
  }

  private updateFrustum(halfH: number): void {
    const w = this.cachedViewportW;
    const h = this.cachedViewportH;
    if (
      Math.abs(halfH - this.lastFrustumHalfH) < 0.0005 &&
      w === this.lastFrustumW &&
      h === this.lastFrustumH
    ) {
      return;
    }
    this.lastFrustumHalfH = halfH;
    this.lastFrustumW = w;
    this.lastFrustumH = h;
    const aspect = w / h;
    this.camera.left = -halfH * aspect;
    this.camera.right = halfH * aspect;
    this.camera.top = halfH;
    this.camera.bottom = -halfH;
    this.camera.updateProjectionMatrix();
  }

  public onContextLostChange?: (lost: boolean, reason?: string) => void;

  private markContextLost(reason = 'webglcontextlost'): void {
    if (reason) this.lastContextLostReason = reason;
    if (!this.contextLost) {
      this.contextLost = true;
      this.onContextLostChange?.(true, this.lastContextLostReason);
    }
  }

  private isContextUnavailable(): boolean {
    if (this.destroyed || this.contextLost) return true;
    try {
      const gl = this.renderer.getContext();
      if (!gl || gl.isContextLost()) {
        this.markContextLost('gl.isContextLost()');
        return true;
      }
    } catch {
      this.markContextLost('getContext() threw');
      return true;
    }
    return false;
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    const statusMsg = (e as WebGLContextEvent).statusMessage;
    this.markContextLost(statusMsg || 'webglcontextlost event');
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.lastContextLostReason = '';
    this.onContextLostChange?.(false);
  };

  private isWorldVisible(
    x: number,
    z: number,
    radius: number,
    maxH = 2.5,
    minY = 0
  ): boolean {
    const dx = x - this.camFocusX;
    const dy = -this.camFocusY;
    const dz = z - this.camFocusZ;
    const pad = 4.2;
    const sx = dx * this.camRightX + dy * this.camRightY + dz * this.camRightZ;
    const halfW = this.camera.right;
    if (sx < -(halfW + radius + pad) || sx > halfW + radius + pad) return false;
    const baseY = dx * this.camUpX + dy * this.camUpY + dz * this.camUpZ;
    const rVert = radius * 0.68 + pad;
    const halfH = this.camera.top;
    const upY = Math.max(0.45, this.camUpY);
    if (baseY + maxH * upY + rVert < -halfH) return false;
    if (baseY + minY * upY - rVert > halfH) return false;
    return true;
  }

  private syncInstancedMesh(mesh: THREE.InstancedMesh, count: number, updateColor = false): void {
    mesh.count = count;
    if (count > 0) {
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, count * 16);
      mesh.instanceMatrix.needsUpdate = true;
      if (updateColor && mesh.instanceColor) {
        mesh.instanceColor.clearUpdateRanges();
        mesh.instanceColor.addUpdateRange(0, count * 3);
        mesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private syncPoolCounts(pool: OutlinedInstancedPool, count: number, updateColor = false): void {
    this.syncInstancedMesh(pool.main, count, updateColor);
    this.syncInstancedMesh(pool.outline, count, false);
  }

  private presentFrame(
    timeSec: number,
    distortionPulse: number,
    chronosStrength = 0,
    whiteFlash = 0,
    grainStrength = 0,
    sandevistanStrength = 0
  ): void {
    // Keep a consistent render target path whenever post-processing is enabled so kills/projectiles
    // never toggle between direct canvas and rtScene (eliminates micro background brightness flashes).
    const hasMandatoryPostFx =
      sandevistanStrength > 0.005 || whiteFlash > 0.005 || grainStrength > 0.005;
    const wantsPost =
      Boolean(this.rtScene && this.postScene && this.postCamera && this.postMat) &&
      (this.qualityConfig.postProcessing || hasMandatoryPostFx);

    const now = typeof performance !== 'undefined' ? performance.now() : 0;
    if (wantsPost && this.rtScene && this.postScene && this.postCamera && this.postMat) {
      this.postMat.uniforms.uTime.value = timeSec;
      this.postMat.uniforms.uPulse.value = distortionPulse;
      this.postMat.uniforms.uChronos.value = chronosStrength;
      this.postMat.uniforms.uWhiteFlash.value = whiteFlash;
      this.postMat.uniforms.uGrain.value = grainStrength;
      this.postMat.uniforms.uAstigmatism.value = this.smoothAstigmatismFactor;
      this.postMat.uniforms.uSandevistan.value = sandevistanStrength;
      this.renderer.setRenderTarget(this.rtScene);
      this.renderer.render(this.scene, this.camera);
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.postScene, this.postCamera);
    } else {
      this.renderer.render(this.scene, this.camera);
      if (whiteFlash > 0.01 && this.overlayCtx) {
        if (this.overlayCanvas.style.display !== 'block') {
          this.overlayCanvas.style.display = 'block';
        }
        this.overlayCtx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, whiteFlash).toFixed(3)})`;
        this.overlayCtx.fillRect(0, 0, this.overlayCanvas.width, this.overlayCanvas.height);
        this.overlayDirty = true;
      }
    }
    if (now > 0 && !this.benchmarkingFpsSuppress) {
      if (this.lastPresentMs > 0) {
        const frameDelta = now - this.lastPresentMs;
        if (frameDelta > 0.5 && frameDelta < 5000) {
          const alpha = frameDelta >= 250 ? 0.5 : 0.12;
          this.measuredFrameMs = this.measuredFrameMs * (1 - alpha) + frameDelta * alpha;
        }
      }
      this.lastPresentMs = now;
      if (this.fpsSampleTime <= 0) {
        this.fpsSampleTime = now;
        this.frameCount = 0;
      } else {
        this.frameCount++;
        if (now - this.fpsSampleTime >= 500) {
          this.measuredFps = (this.frameCount * 1000) / (now - this.fpsSampleTime);
          this.frameCount = 0;
          this.fpsSampleTime = now;
        }
      }
    }
  }

  public getRenderStats(): {
    fps: number;
    frameMs: number;
    effectiveDpr: number;
    dynamicScale: number;
    drawCalls: number;
    triangles: number;
    geometries: number;
    textures: number;
    qualityPreset: GraphicsQualityPreset;
    canvasWidth: number;
    canvasHeight: number;
    shadowsActive: boolean;
    postFxActive: boolean;
    isSoftwareGl: boolean;
    gpuRenderer: string;
  } {
    return {
      fps: Math.round(this.measuredFps || 60),
      frameMs: Number((this.measuredFrameMs || 16.6).toFixed(2)),
      effectiveDpr: Number((this.smoothDpr || 1.0).toFixed(2)),
      dynamicScale: Number(this.dynamicResScale.toFixed(2)),
      drawCalls: this.renderer.info.render.calls || 0,
      triangles: this.renderer.info.render.triangles || 0,
      geometries: this.renderer.info.memory.geometries || 0,
      textures: this.renderer.info.memory.textures || 0,
      qualityPreset: this.qualityPreset,
      canvasWidth: this.renderer.domElement.width || 0,
      canvasHeight: this.renderer.domElement.height || 0,
      shadowsActive: Boolean(this.renderer.shadowMap.enabled && this.smoothShadowFactor > 0.015),
      postFxActive: Boolean(this.rtScene && this.qualityConfig.postProcessing),
      isSoftwareGl: this.isSoftwareGl,
      gpuRenderer: this.gpuRendererString || 'unknown',
    };
  }

  triggerConstellationPulse(strength = 0.65): void {
    this.constellationPulse = Math.max(this.constellationPulse, strength);
  }

  projectConstellationNodes(
    nodes: ReadonlyArray<{ worldX: number; worldZ: number; worldY?: number }>,
    outPx: Array<{ x: number; y: number }>
  ): boolean {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w <= 0 || h <= 0) return false;
    this.camera.updateMatrixWorld();
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const wy = n.worldY ?? 0.28;
      _pos.set(n.worldX, wy, n.worldZ).project(this.camera);
      outPx[i] = {
        x: (_pos.x * 0.5 + 0.5) * w,
        y: (-_pos.y * 0.5 + 0.5) * h,
      };
    }
    return true;
  }

  public projectWorldToScreen(
    wx: number,
    wy: number,
    wz: number
  ): { x: number; y: number; w: number; h: number } | null {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w <= 0 || h <= 0) return null;
    this.camera.updateMatrixWorld();
    _pos.set(wx, wy, wz).project(this.camera);
    return {
      x: (_pos.x * 0.5 + 0.5) * w,
      y: (-_pos.y * 0.5 + 0.5) * h,
      w,
      h,
    };
  }

  private clearGameplayWorldPools(): void {
    this.smoothSandevistan = 0;
    if (this.bootStage >= 1) {
      for (let i = 0; i < this.bossRigPool.length; i++) {
        this.bossRigPool[i].group.visible = false;
        this.bossRigPool[i].assignedId = -1;
      }
      for (let c = 0; c < CHIMERA_CROWN_KINDS.length; c++) {
        this.syncPoolCounts(this.chimeraCrownPools[CHIMERA_CROWN_KINDS[c]], 0);
      }
      this.shadowPool.count = 0;
      this.dropShadowPool.count = 0;
      this.monolithCrackPool.count = 0;
      this.craterPool.count = 0;
      this.crystalPool.main.count = 0;
      this.crystalPool.outline.count = 0;
      this.syncPoolCounts(this.barrierPool, 0);
      (Object.keys(this.shardPools) as ShardShape[]).forEach((s) =>
        this.syncPoolCounts(this.shardPools[s], 0)
      );
    }
    if (this.bootStage >= 2) {
      this.shieldRingMesh.visible = false;
      this.beamInnerPool.count = 0;
      this.lanceTrailPool.count = 0;
      this.cubeTrailPool.count = 0;
      this.scytheGhostPool.count = 0;
      this.scytheSlashPool.count = 0;
      this.whipPool.count = 0;
      this.whipScarGroundPool.count = 0;
      this.whipScarLightPool.count = 0;
      this.pendulumBreachGroundPool.count = 0;
      this.pendulumBreachSlashPool.count = 0;
      this.trailTilePool.count = 0;
      for (let s = 0; s < this.trailGroundRibbonSlots.length; s++) {
        this.trailGroundRibbonSlots[s].mesh.visible = false;
        this.trailGroundRibbonSlots[s].geo.setDrawRange(0, 0);
        this.trailCurtainRibbonSlots[s].mesh.visible = false;
        this.trailCurtainRibbonSlots[s].geo.setDrawRange(0, 0);
      }
      this.vortexRingPool.count = 0;
      this.arcPool.count = 0;
      this.telegraphPool.count = 0;
      this.slamTelegraphPool.count = 0;
      this.forcefieldDomePool.count = 0;
      this.auroraPulsePool.count = 0;
      this.teslaZonePool.count = 0;
      this.chronoDialPool.count = 0;
      this.temporalEchoPool.count = 0;
      this.temporalChargePipPool.count = 0;
      this.eliteElectricOrbPool.count = 0;
      this.mortarTelegraphPool.count = 0;
      this.ringPool.count = 0;
      this.sphereWavePool.count = 0;
      this.beamFlarePool.count = 0;
      this.pylonOrbPool.count = 0;
      this.syncPoolCounts(this.enemyOrbPool, 0);
      this.enemyOrbCorePool.count = 0;
      this.enemyProjTrailPool.count = 0;
      this.enemyChargeMotePool.count = 0;
      this.modifierAuraRingPool.count = 0;
      this.aegisDomeMesh.visible = false;
      this.colossusFrameGroup.visible = false;
      for (let sm = 0; sm < this.singularityMonoliths.length; sm++) {
        this.singularityMonoliths[sm].group.visible = false;
      }
      this.syncPoolCounts(this.enemyLobPool, 0);
      this.syncPoolCounts(this.enemyArrowPool, 0);
      this.deathSpikePool.count = 0;
      this.relicEdgeInst.count = 0;
      this.relicCoreInst.count = 0;
      this.relicHaloInst.count = 0;
      this.syncPoolCounts(this.lancePool, 0);
      this.syncPoolCounts(this.cubePool, 0);
      this.syncPoolCounts(this.scythePool, 0);
      this.syncPoolCounts(this.discPool, 0);
      this.syncPoolCounts(this.mortarPool, 0);
      this.syncPoolCounts(this.orbitPool, 0);
      this.syncPoolCounts(this.familiarPool, 0);
      this.syncPoolCounts(this.familiarBoltPool, 0);
      this.syncPoolCounts(this.starBoomerangPool, 0);
      this.starMeteorFirePool.count = 0;
      this.syncPoolCounts(this.tesseractMinePool, 0);
      for (let t = 0; t < this.pylonPools.length; t++) {
        this.syncPoolCounts(this.pylonPools[t], 0);
      }
      this.syncPoolCounts(this.vortexCorePool, 0);
    }
    if (this.bootStage >= 3) {
      this.cloneGroup.visible = false;
      this.focusVisuals?.hide();
      this.solarBeamVisuals?.hide();
      this.kaleideodVisuals?.hide();
      this.barrier3dVisuals?.hide();
      this.syncPoolCounts(this.pendulumBobPool, 0);
      this.syncPoolCounts(this.pendulumChainPool, 0);
      this.resonanceHaloPool.count = 0;
      this.syncPoolCounts(this.resonancePrismPool, 0);
      this.guillotineFramePool.count = 0;
      this.syncPoolCounts(this.guillotineArchPool, 0);
      this.syncPoolCounts(this.guillotineBladePool, 0);
      this.minkowskiOuterPool.count = 0;
      this.minkowskiInnerPool.count = 0;
      this.minkowskiRingPool.count = 0;
      this.syncPoolCounts(this.prismNodePool, 0);
      this.prismHaloPool.count = 0;
      this.prismBifrostPool.count = 0;
      this.prismScorchPool.count = 0;
      this.prismGuidePool.count = 0;
      this.vortexGlassHolePool.count = 0;
      for (let s = 0; s < this.sealedPolySlots.length; s++) {
        this.sealedPolySlots[s].fillMesh.visible = false;
        this.sealedPolySlots[s].edgeMesh.visible = false;
        this.sealedPolySlots[s].zoneId = -1;
      }
      this.coopAllyEdgeInst.count = 0;
      this.coopAllyInnerInst.count = 0;
      this.coopAllyShieldInst.count = 0;
      for (let s = 0; s < this.coopAllySkinMeshes.length; s++) {
        this.coopAllySkinMeshes[s].count = 0;
        this.coopAllyJointMeshes[s].count = 0;
        this.coopAllyEnchantAuraMeshes[s].count = 0;
      }
      this.coopTetherParticleInst.count = 0;
      this.coopAllyShieldDomeInst.count = 0;
      this.coopReviveRingInst.count = 0;
      this.introHyperEdgeInst.count = 0;
      this.introShockSphereMesh.visible = false;
      this.introShockOuterMesh.visible = false;
      if (this.katnysHeartPool) this.katnysHeartPool.count = 0;
    }
  }

  shiftSanctuaryCamera(dx: number, dz: number): void {
    this.camX += dx;
    this.camZ += dz;
    if (this.tesseractGroup) {
      this.tesseractGroup.position.x += dx;
      this.tesseractGroup.position.z += dz;
    }
  }

  getLastConstellationTimeSec(): number {
    return this.lastConstellationTimeSec;
  }

  renderConstellationShowcase(
    timeSec: number,
    dt: number,
    biome: ClayBiome,
    nodes: ReadonlyArray<{
      worldX: number;
      worldY?: number;
      worldZ: number;
      powerUnits: number;
      isActive?: boolean;
      isUnlocked?: boolean;
      kind?: 'merit' | 'weapon';
      progress?: number;
      tierHex?: number;
      rankNorm?: number;
      satelliteCount?: number;
    }>,
    _arenaId: SpawnArenaId = 'base',
    arenaSeed = 1337,
    avatar?: {
      x: number;
      z: number;
      vx: number;
      vz: number;
      heading: number;
      moveAmt: number;
      colorId: TesseractColorId;
      materialId: TesseractMaterialId;
      energyColorId: EnergyColorId;
      playerScale: number;
      enchantEnabled: boolean;
      enchantColorId: EnchantmentColorId;
    },
    shrineState?: {
      x: number;
      z: number;
      destroyed: boolean;
      forgingProgress: number; // 0..1 active minting pulse
      forgingTierHex: number;
      shatterProgress: number; // 0..1 when shattering on final craft
      isNear?: boolean;
      drops: ReadonlyArray<{
        x: number;
        y: number;
        z: number;
        rotX: number;
        rotZ: number;
        scale: number;
        tierHex: number;
      }>;
    }
  ): void {
    if (this.isContextUnavailable()) return;
    this.ensureGameplayPoolsReady();
    this.clearOverlayIfNeeded();
    // Always force the clean flat 'base' arena in the 3D Sanctuary for effortless navigation
    const effectiveArena: SpawnArenaId = 'base';
    this.applyBiome(biome, effectiveArena);
    if (avatar) {
      this.applyEnergyColor(
        avatar.energyColorId,
        avatar.colorId,
        avatar.enchantColorId,
        avatar.enchantEnabled
      );
    }
    const cw = Math.max(1, this.container.clientWidth);
    const ch = Math.max(1, this.container.clientHeight);
    const aspect = cw / ch;
    const constHalfHBase = aspect < 1.15 ? Math.min(25, 14.2 / Math.max(0.56, aspect * 0.9)) : 14.2;
    const rawShatterP =
      shrineState && shrineState.shatterProgress > 0 && shrineState.shatterProgress < 1
        ? shrineState.shatterProgress
        : 0;
    const cineSmooth = (a: number, b: number, x: number): number => {
      const t = Math.max(0, Math.min(1, (x - a) / Math.max(1e-4, b - a)));
      return t * t * (3 - 2 * t);
    };
    let shatterZoomDelta = 0;
    let shatterFocusW = 0;
    let shatterShakeAmp = 0;
    if (rawShatterP > 0) {
      const chargeIn = cineSmooth(0.0, 0.27, rawShatterP);
      const releaseOut = 1 - cineSmooth(0.76, 0.99, rawShatterP);
      shatterFocusW = Math.min(0.88, (chargeIn * 0.88) * releaseOut);
      const zoomIn = rawShatterP < 0.28 ? -2.4 * chargeIn : -2.4 * (1 - cineSmooth(0.28, 0.56, rawShatterP));
      const punchOut =
        rawShatterP >= 0.28
          ? 1.9 * Math.exp(-(rawShatterP - 0.28) * 5.2) * cineSmooth(0.28, 0.34, rawShatterP)
          : 0;
      shatterZoomDelta = zoomIn + punchOut;
      if (rawShatterP < 0.28) {
        shatterShakeAmp = 0.05 + chargeIn * 0.22;
      } else {
        shatterShakeAmp = 1.05 * Math.exp(-(rawShatterP - 0.28) * 3.8);
      }
    }
    const constHalfH = Math.max(10.5, constHalfHBase + shatterZoomDelta);
    this.updateFrustum(constHalfH);
    this.lastConstellationTimeSec = timeSec;

    this.fractureTimeUniform.value = timeSec;
    this.beamShaderMat.uniforms.uTime.value = timeSec;
    this.ringShaderMat.uniforms.uTime.value = timeSec;
    this.arcShaderMat.uniforms.uTime.value = timeSec;
    this.telegraphShaderMat.uniforms.uTime.value = timeSec;
    this.flareShaderMat.uniforms.uTime.value = timeSec;
    this.constellationStarMat.uniforms.uTime.value = timeSec;
    weaponChromaticUniforms.uTime.value = timeSec;
    this.applyFogBlend(0.32);
    this.updateMapStyleDecor(timeSec, avatar?.x ?? 0, avatar?.z ?? 0);

    const avX = avatar?.x ?? 0;
    const avZ = avatar?.z ?? 0;
    const avVx = avatar?.vx ?? 0;
    const avVz = avatar?.vz ?? 0;
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    this.camX = THREE.MathUtils.damp(this.camX, avX, 8.5, safeDt);
    this.camZ = THREE.MathUtils.damp(this.camZ, avZ, 8.5, safeDt);

    let sancFocusX = this.camX;
    let sancFocusZ = this.camZ;
    let sancYaw = 0;
    let sancElev = 0;
    if (this.cameraMode !== 'fixed') {
      const cin = this.cameraMode === 'cinematic' ? 1.35 : 1.0;
      this.camSmoothVx = THREE.MathUtils.damp(this.camSmoothVx, avVx, 3.0, safeDt);
      this.camSmoothVz = THREE.MathUtils.damp(this.camSmoothVz, avVz, 3.0, safeDt);
      const spd = Math.hypot(this.camSmoothVx, this.camSmoothVz);
      const spNorm = Math.min(1, spd / 10);
      const leadScale = spNorm > 0.04 ? (1.05 * cin * spNorm) / Math.max(0.01, spd) : 0;
      this.camLeadX = THREE.MathUtils.damp(this.camLeadX, this.camSmoothVx * leadScale, 2.2, safeDt);
      this.camLeadZ = THREE.MathUtils.damp(this.camLeadZ, this.camSmoothVz * leadScale, 2.2, safeDt);
      const latVel = (-this.camSmoothVx + this.camSmoothVz) * 0.70710678;
      this.camYawOffset = THREE.MathUtils.damp(
        this.camYawOffset,
        THREE.MathUtils.clamp(latVel * 0.0022 * cin, -0.028 * cin, 0.028 * cin),
        1.8,
        safeDt
      );
      this.camElevOffset = THREE.MathUtils.damp(
        this.camElevOffset,
        -0.75 * spNorm * cin,
        1.7,
        safeDt
      );
      sancFocusX += this.camLeadX;
      sancFocusZ += this.camLeadZ;
      sancYaw = this.camYawOffset;
      sancElev = this.camElevOffset;
    } else {
      this.camLeadX = 0;
      this.camLeadZ = 0;
      this.camYawOffset = 0;
      this.camElevOffset = 0;
    }

    if (shrineState && shatterFocusW > 0.001) {
      sancFocusX = THREE.MathUtils.lerp(sancFocusX, shrineState.x, shatterFocusW);
      sancFocusZ = THREE.MathUtils.lerp(sancFocusZ, shrineState.z, shatterFocusW);
    }
    const shakeX =
      shatterShakeAmp > 0.002 ? Math.sin(timeSec * 57.3) * shatterShakeAmp : 0;
    const shakeY =
      shatterShakeAmp > 0.002 ? Math.cos(timeSec * 68.1) * shatterShakeAmp * 0.6 : 0;
    const shakeZ =
      shatterShakeAmp > 0.002 ? Math.sin(timeSec * 49.7 + 1.4) * shatterShakeAmp : 0;

    const sancAz = Math.PI * 0.25 + sancYaw;
    const sancCamR = 59.39697; // hypot(42, 42)
    this.camera.up.set(0, 1, 0);
    this.camera.position.set(
      sancFocusX + shakeX + Math.cos(sancAz) * sancCamR,
      38 + sancElev + shakeY,
      sancFocusZ + shakeZ + Math.sin(sancAz) * sancCamR
    );
    this.camera.lookAt(sancFocusX + shakeX * 0.4, 0.35 + shakeY * 0.3, sancFocusZ + shakeZ * 0.4);
    this.camera.updateMatrixWorld();
    this.syncCameraProjectionBasis(sancFocusX, 0.35, sancFocusZ);

    this.keyLight.position.set(sancFocusX + 22, 38, sancFocusZ + 16);
    this.keyLight.target.position.set(sancFocusX, 0, sancFocusZ);
    this.abyssLight.position.set(avX, 8.5, avZ);
    this.tesseractEnergyLight.position.set(avX, 2.0, avZ);
    this.tesseractLightHalo.position.set(avX, 0.042, avZ);
    this.tesseractLightHalo.visible = true;
    this.tesseractLightHaloMat.uniforms.uTime.value = timeSec;

    this.advanceQualitySmoothing(dt, effectiveArena);
    this.floorMesh.visible = true;
    this.floorMesh.position.set(sancFocusX, 0, sancFocusZ);
    const tileWorldSize = 240 / (this.floorTex.repeat.x || 14);
    this.floorTex.offset.set(sancFocusX / tileWorldSize, -sancFocusZ / tileWorldSize);
    this.floorHoleUniforms.uHolesEnabled.value = 0;
    this.floorHoleUniforms.uHoleTime.value = timeSec;
    this.fogOverlayMat.uniforms.uTime.value = timeSec;
    this.fogOverlayMat.uniforms.uCamOffset.value.set(sancFocusX, sancFocusZ);
    this.fogOverlayMesh.position.set(sancFocusX, 3.8, sancFocusZ);
    this.fogOverlayMesh.visible = this.smoothFogQualityFactor > 0.015;
    // Keep the 4D Sanctuary floor clean & readable — no random combat obstacle pillars
    this.syncPoolCounts(this.pillarPool, 0);
    this.syncPoolCounts(this.spirePool, 0);
    this.syncPoolCounts(this.anchorPool, 0);
    this.syncPoolCounts(this.tetraPropPool, 0);
    this.syncPoolCounts(this.torusPropPool, 0);
    this.syncPoolCounts(this.hourglassPropPool, 0);
    this.syncPoolCounts(this.tallColumnPool, 0);
    this.syncPoolCounts(this.solidPyramidPool, 0);
    this.syncPoolCounts(this.solidTorusPool, 0);
    this.syncPoolCounts(this.solidOctaPool, 0);

    // Zero enemies in the Sanctuary — calm geometric exploration space
    this.constellationPassers.length = 0;
    this.clearGameplayWorldPools();
    (Object.keys(this.enemyPools) as StandardEnemyKind[]).forEach((kind) => {
      this.syncPoolCounts(this.enemyPools[kind], 0);
    });

    let ambShadowIdx = 0;

    // Show the player's actual customized 3D Tesseract moving freely across the Sanctuary
    this.tesseractGroup.visible = true;
    this.updateHollowTesseract(
      avX,
      avZ,
      timeSec,
      avatar?.heading ?? 0,
      1,
      false,
      avatar?.playerScale ?? 1,
      avatar?.colorId ?? 'obsidian',
      avatar?.materialId ?? 'matte_clay',
      avatar?.energyColorId ?? 'prism_classic',
      false,
      0,
      0,
      dt,
      avatar?.enchantEnabled ?? false,
      avatar?.enchantColorId ?? 'arcane_violet',
      false,
      0,
      0,
      false
    );
    if (ambShadowIdx < MAX_SHADOWS) {
      const pScale = avatar?.playerScale ?? 1;
      _pos.set(avX, 0.025, avZ);
      _quat.identity();
      _scale.set(2.35 * pScale, 1, 2.35 * pScale);
      _mat4.compose(_pos, _quat, _scale);
      this.shadowPool.setMatrixAt(ambShadowIdx++, _mat4);
    }

    // West Wing = Merit Stars (luminous white points / matte locked spheres)
    // East Wing = Weapon Skill Tree (stepped octagonal plinths + floating geometric crystal beacons)
    const STAR_Y = 0.28;
    let starIdx = 0;
    let lockedIdx = 0;
    let plinthIdx = 0;
    let spireIdx = 0;
    let haloIdx = 0;
    let crystalIdx = 0;

    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (node.kind === 'weapon') {
        if (plinthIdx >= 28) continue;
        const activeBoost = node.isActive ? 1.0 : 0.0;
        const prog = Math.max(0, Math.min(1, node.progress ?? 0));
        const rankNorm = Math.max(0, Math.min(1, node.rankNorm ?? 0));
        const evoLevel = Math.max(prog, prog * 0.65 + rankNorm * 0.35);
        const hoverScale = 1.0 + activeBoost * 0.14;
        const accentHex =
          node.tierHex ?? (prog >= 0.99 ? 0xf59e0b : prog > 0.35 ? 0x38bdf8 : 0xd4d4d8);

        // 1. Octagonal stepped plinth on the floor — grows wider & darker anodized metallic with progress
        const plinthHeightScale = 0.95 + evoLevel * 0.48;
        _pos.set(node.worldX, 0.28 * plinthHeightScale, node.worldZ);
        _euler.set(0, Math.PI * 0.125, 0);
        _quat.setFromEuler(_euler);
        _scale.set(hoverScale * (1 + evoLevel * 0.08), plinthHeightScale, hoverScale * (1 + evoLevel * 0.08));
        _mat4.compose(_pos, _quat, _scale);
        this.weaponPlinthPool.main.setMatrixAt(plinthIdx, _mat4);
        this.weaponPlinthPool.outline.setMatrixAt(plinthIdx, _mat4);
        _color.setHex(node.isActive ? 0x0e0e10 : evoLevel > 0.72 ? 0x18181b : evoLevel > 0.2 ? 0x27272a : 0x3f3f46);
        this.weaponPlinthPool.main.setColorAt(plinthIdx, _color);
        plinthIdx++;

        // 2. Evolving stone pylon obelisk emerging cleanly from the plinth as upgrades unlock
        const spireHeight = 0.22 + evoLevel * 1.15 + rankNorm * 0.45;
        if (spireIdx < 28) {
          _pos.set(node.worldX, 0.48 + spireHeight * 0.55, node.worldZ);
          _euler.set(0, Math.PI * 0.125 + timeSec * (0.15 * evoLevel), 0);
          _quat.setFromEuler(_euler);
          _scale.set(0.68 + evoLevel * 0.32, spireHeight, 0.68 + evoLevel * 0.32);
          _mat4.compose(_pos, _quat, _scale);
          this.weaponPylonSpirePool.main.setMatrixAt(spireIdx, _mat4);
          this.weaponPylonSpirePool.outline.setMatrixAt(spireIdx, _mat4);
          _color.setHex(evoLevel >= 0.96 ? 0xd97706 : evoLevel > 0.35 ? accentHex : 0x52525b);
          this.weaponPylonSpirePool.main.setColorAt(spireIdx, _color);
          spireIdx++;
        }

        // 3. Tilted geometric halo rings around evolved pylons
        const crystalBaseY = 1.48 + evoLevel * 1.15 + rankNorm * 0.42;
        if (haloIdx < 48 && (evoLevel > 0.28 || activeBoost > 0.5)) {
          const ringScale = (0.78 + evoLevel * 0.34) * hoverScale;
          _pos.set(node.worldX, crystalBaseY, node.worldZ);
          _euler.set(
            Math.PI * 0.36 + Math.sin(timeSec * 1.3 + i) * 0.14,
            timeSec * (0.8 + evoLevel * 0.9) + i,
            0.25
          );
          _quat.setFromEuler(_euler);
          _scale.setScalar(ringScale);
          _mat4.compose(_pos, _quat, _scale);
          this.weaponPylonHaloPool.setMatrixAt(haloIdx, _mat4);
          _color.setHex(accentHex);
          this.weaponPylonHaloPool.setColorAt(haloIdx, _color);
          haloIdx++;

          if (haloIdx < 48 && evoLevel >= 0.68) {
            _pos.set(node.worldX, crystalBaseY + 0.14, node.worldZ);
            _euler.set(
              -Math.PI * 0.36 + Math.cos(timeSec * 1.1 + i) * 0.14,
              -timeSec * 1.15 + i * 0.7,
              -0.25
            );
            _quat.setFromEuler(_euler);
            _scale.setScalar(ringScale * 0.82);
            _mat4.compose(_pos, _quat, _scale);
            this.weaponPylonHaloPool.setMatrixAt(haloIdx, _mat4);
            _color.setHex(evoLevel >= 0.96 ? 0xfacc15 : 0xffffff);
            this.weaponPylonHaloPool.setColorAt(haloIdx, _color);
            haloIdx++;
          }
        }

        // 4. Floating main crystal beacon above pylon apex
        if (crystalIdx < 96) {
          const bobY = crystalBaseY + Math.sin(timeSec * 2.1 + i * 0.85) * 0.14 + activeBoost * 0.16;
          const cScale = 0.72 + evoLevel * 0.38 + activeBoost * 0.18;
          _pos.set(node.worldX, bobY, node.worldZ);
          _euler.set(
            Math.sin(timeSec * 0.9 + i) * 0.18,
            timeSec * (0.7 + evoLevel * 0.85) + i * 0.6,
            Math.cos(timeSec * 0.7 + i) * 0.12
          );
          _quat.setFromEuler(_euler);
          _scale.set(cScale, cScale * 1.38, cScale);
          _mat4.compose(_pos, _quat, _scale);
          this.weaponCrystalPool.main.setMatrixAt(crystalIdx, _mat4);
          this.weaponCrystalPool.outline.setMatrixAt(crystalIdx, _mat4);
          _color.setHex(accentHex);
          this.weaponCrystalPool.main.setColorAt(crystalIdx, _color);
          crystalIdx++;
        }

        // 5. Orbiting satellite shards reflecting unlocked branches / mastery
        const satCount = Math.min(3, Math.max(0, node.satelliteCount ?? Math.floor(evoLevel * 3.1)));
        for (let s = 0; s < satCount && crystalIdx < 96; s++) {
          const ang = timeSec * (1.35 + evoLevel * 0.7) + (s * Math.PI * 2) / satCount + i * 0.5;
          const orbR = 1.28 + evoLevel * 0.28;
          const sx = node.worldX + Math.cos(ang) * orbR;
          const sz = node.worldZ + Math.sin(ang) * orbR;
          const sy = crystalBaseY - 0.1 + Math.sin(timeSec * 2.6 + s * 1.8) * 0.16;
          _pos.set(sx, sy, sz);
          _euler.set(timeSec * 1.4, ang, 0.35);
          _quat.setFromEuler(_euler);
          _scale.set(0.28, 0.42, 0.28);
          _mat4.compose(_pos, _quat, _scale);
          this.weaponCrystalPool.main.setMatrixAt(crystalIdx, _mat4);
          this.weaponCrystalPool.outline.setMatrixAt(crystalIdx, _mat4);
          _color.setHex(evoLevel >= 0.96 ? 0xfef08a : accentHex);
          this.weaponCrystalPool.main.setColorAt(crystalIdx, _color);
          crystalIdx++;
        }

        if (ambShadowIdx < MAX_SHADOWS) {
          _pos.set(node.worldX, 0.02, node.worldZ);
          _quat.identity();
          _scale.set((3.0 + evoLevel * 0.65) * hoverScale, 1, (3.0 + evoLevel * 0.65) * hoverScale);
          _mat4.compose(_pos, _quat, _scale);
          this.shadowPool.setMatrixAt(ambShadowIdx++, _mat4);
        }
        continue;
      }

      const unlocked = node.isUnlocked !== false;
      const baseFloatY = node.worldY ?? 1.65;
      const floatBob = Math.sin(timeSec * 1.15 + i * 0.65) * 0.36;
      const nodeY = baseFloatY + floatBob;
      if (unlocked) {
        if (starIdx >= 32) continue;
        const powerNorm = Math.min(1, node.powerUnits / 6);
        const activeBoost = node.isActive ? 1.0 : 0.0;
        const pulseScale = 2.25 + powerNorm * 0.45 + activeBoost * 0.38;

        _pos.set(node.worldX, nodeY, node.worldZ);
        _quat.copy(this.camera.quaternion);
        _scale.setScalar(pulseScale);
        _mat4.compose(_pos, _quat, _scale);
        this.constellationStarPool.setMatrixAt(starIdx, _mat4);
        _color.setRGB(activeBoost, powerNorm, (i + 1) / 11);
        this.constellationStarPool.setColorAt(starIdx, _color);
        starIdx++;

        // Soft floating ground contact shadow directly beneath each elevated Tesseract star
        if (ambShadowIdx < MAX_SHADOWS) {
          const shadowSize = Math.max(1.05, 1.85 - nodeY * 0.16);
          _pos.set(node.worldX, 0.02, node.worldZ);
          _quat.identity();
          _scale.set(shadowSize, 1, shadowSize);
          _mat4.compose(_pos, _quat, _scale);
          this.shadowPool.setMatrixAt(ambShadowIdx++, _mat4);
        }
      } else {
        if (lockedIdx >= 32) continue;
        const hover = node.isActive ? 1.15 : 1.0;
        _pos.set(node.worldX, Math.max(0.95, nodeY * 0.78) * hover, node.worldZ);
        _quat.identity();
        _scale.setScalar(hover);
        _mat4.compose(_pos, _quat, _scale);
        this.lockedSpherePool.main.setMatrixAt(lockedIdx, _mat4);
        this.lockedSpherePool.outline.setMatrixAt(lockedIdx, _mat4);
        lockedIdx++;

        if (ambShadowIdx < MAX_SHADOWS) {
          _pos.set(node.worldX, 0.02, node.worldZ);
          _quat.identity();
          _scale.set(2.0 * hover, 1, 2.0 * hover);
          _mat4.compose(_pos, _quat, _scale);
          this.shadowPool.setMatrixAt(ambShadowIdx++, _mat4);
        }
      }
    }

    // Render 3D Sanctuaire de Mérites + smooth shattering debris + rolling camera-facing Merit billboards
    let shatterDebrisCount = 0;
    let dropCount = 0;
    const smoothStep01 = (a: number, b: number, x: number): number => {
      const t = Math.max(0, Math.min(1, (x - a) / Math.max(1e-4, b - a)));
      return t * t * (3 - 2 * t);
    };
    let shatterEnergyCount = 0;
    if (shrineState) {
      this.meritShrineGroup.visible = true;
      this.meritShrineGroup.position.set(shrineState.x, 0, shrineState.z);
      const shatterP = Math.max(0, Math.min(1, shrineState.shatterProgress));
      const isShattering = shatterP > 0 && shatterP < 1;
      const showRuined = shrineState.destroyed && !isShattering;
      const chargeP = isShattering ? Math.min(1, shatterP / 0.28) : 0;
      const boomP = isShattering && shatterP >= 0.28 ? Math.min(1, (shatterP - 0.28) / 0.72) : 0;
      this.shrineIntactGroup.visible = !showRuined && (!isShattering || shatterP < 0.72);
      this.shrineRuinedGroup.visible = showRuined || (isShattering && shatterP > 0.38);
      this.shrineShatterFxGroup.visible = isShattering;

      if (showRuined) {
        this.shrineRuinedGroup.scale.set(1, 1, 1);
      } else if (isShattering && shatterP > 0.38) {
        const ruinIn = smoothStep01(0.38, 0.78, shatterP);
        this.shrineRuinedGroup.scale.set(
          0.86 + 0.14 * ruinIn,
          Math.max(0.005, ruinIn),
          0.86 + 0.14 * ruinIn
        );
      }

      if (!showRuined && this.shrineIntactGroup.visible) {
        const fp = Math.max(0, Math.min(1, shrineState.forgingProgress));
        const overchargeSpin = isShattering && shatterP < 0.28 ? chargeP * chargeP * 13.5 : 0;
        const spinBoost = 1 + fp * 5.6 + overchargeSpin + (shrineState.isNear ? 0.68 : 0);
        const coreLift =
          2.48 +
          Math.sin(timeSec * 2.3) * 0.15 +
          Math.sin(fp * Math.PI) * 0.88 +
          (isShattering ? chargeP * 0.78 - boomP * 0.45 : 0);
        const ringFade =
          isShattering && shatterP >= 0.28
            ? Math.max(0, 1 - smoothStep01(0.28, 0.48, shatterP))
            : 1;
        const coreFade =
          isShattering && shatterP >= 0.28
            ? Math.max(0, 1 - smoothStep01(0.28, 0.38, shatterP))
            : 1;
        const pillarFade =
          isShattering && shatterP >= 0.28
            ? Math.max(0, 1 - smoothStep01(0.56, 0.71, shatterP))
            : 1;

        if (isShattering) {
          if (shatterP < 0.28) {
            const vib = chargeP * chargeP * 0.24;
            this.shrineIntactGroup.position.set(
              Math.sin(timeSec * 64) * vib,
              Math.abs(Math.cos(timeSec * 52)) * vib * 0.35,
              Math.cos(timeSec * 59) * vib
            );
            this.shrineIntactGroup.scale.setScalar(1 + chargeP * 0.05);
          } else {
            const daisSink = smoothStep01(0.42, 0.72, shatterP);
            const daisScale = Math.max(0.001, 1 - smoothStep01(0.44, 0.72, shatterP));
            this.shrineIntactGroup.position.set(0, -0.95 * daisSink, 0);
            this.shrineIntactGroup.scale.set(
              0.84 + 0.16 * daisScale,
              daisScale,
              0.84 + 0.16 * daisScale
            );
          }
        } else {
          this.shrineIntactGroup.position.set(0, 0, 0);
          this.shrineIntactGroup.scale.setScalar(1);
        }

        const ringExpand = isShattering ? (shatterP < 0.28 ? 1 + chargeP * 0.36 : 1.36 + boomP * 2.2) : 1;
        this.shrineOuterRing.position.y = 2.48 + Math.sin(fp * Math.PI) * 0.22 + (isShattering ? chargeP * 0.55 : 0);
        this.shrineOuterRing.rotation.set(
          Math.PI * 0.36 + Math.sin(timeSec * 1.1) * 0.14 + chargeP * 0.65,
          timeSec * 0.68 * spinBoost,
          0.18 + chargeP * 0.4
        );
        this.shrineOuterRing.scale.setScalar(ringFade * ringExpand);

        this.shrineMidRing.position.y = 2.48 + Math.sin(fp * Math.PI) * 0.34 + (isShattering ? chargeP * 0.72 : 0);
        this.shrineMidRing.rotation.set(
          -Math.PI * 0.32 + Math.cos(timeSec * 1.25) * 0.16 - chargeP * 0.55,
          -timeSec * 1.08 * spinBoost,
          -0.26
        );
        this.shrineMidRing.scale.setScalar(ringFade * (isShattering ? ringExpand * 0.92 : 1));

        this.shrineInnerRing.position.y = coreLift;
        this.shrineInnerRing.rotation.set(
          Math.PI * 0.5 + Math.sin(timeSec * 1.9) * 0.35 + chargeP * 1.1,
          timeSec * 1.75 * spinBoost,
          Math.cos(timeSec * 1.4) * 0.25
        );
        this.shrineInnerRing.scale.setScalar(ringFade * (1 + chargeP * 0.55));

        const crownFall =
          isShattering && shatterP >= 0.28 ? smoothStep01(0.28, 0.66, shatterP) : 0;
        const crownLift = isShattering && shatterP < 0.28 ? chargeP * 1.45 : 1.45;
        this.shrineCrownGroup.position.y =
          4.18 +
          Math.sin(timeSec * 1.8) * 0.12 +
          Math.sin(fp * Math.PI) * 0.45 +
          (isShattering ? crownLift - crownFall * 4.4 : 0);
        this.shrineCrownGroup.rotation.set(
          crownFall * 1.45,
          -timeSec * (0.42 + fp * 2.4 + overchargeSpin * 0.4),
          crownFall * 0.95
        );
        this.shrineCrownGroup.scale.setScalar(ringFade * (isShattering && shatterP < 0.28 ? 1 + chargeP * 0.18 : 1));

        this.shrineCoreMesh.position.y = coreLift;
        this.shrineCoreMesh.rotation.set(
          timeSec * 0.85 * spinBoost,
          timeSec * 1.35 * spinBoost,
          0.22
        );
        const chargePulse = isShattering && shatterP < 0.28 ? 1 + chargeP * 0.92 + Math.sin(timeSec * 42) * 0.12 * chargeP : 1;
        const coreScale =
          (1 + Math.sin(fp * Math.PI) * 0.32 + (shrineState.isNear ? 0.08 : 0)) *
          chargePulse *
          coreFade;
        this.shrineCoreMesh.scale.set(coreScale, coreScale * 1.32, coreScale);

        this.shrineCoreInnerMesh.position.y = coreLift;
        this.shrineCoreInnerMesh.rotation.set(
          -timeSec * 1.15 * spinBoost,
          -timeSec * 1.6 * spinBoost,
          timeSec * 0.6
        );
        this.shrineCoreInnerMesh.scale.setScalar(coreScale * 0.88);

        const activeHex =
          isShattering && shatterP < 0.28
            ? shatterP > 0.18
              ? 0xfef08a
              : 0x67e8f9
            : fp > 0.01
              ? shrineState.forgingTierHex
              : 0x2dd4bf;
        const activeEmissive =
          isShattering && shatterP < 0.28
            ? 0xe0f2fe
            : fp > 0.01
              ? shrineState.forgingTierHex
              : 0x0d9488;
        this.shrineCoreMat.color.setHex(activeHex);
        this.shrineCoreMat.emissive.setHex(activeEmissive);
        this.shrineCoreMat.emissiveIntensity =
          (0.72 + fp * 1.45 + chargeP * 4.6 + (shrineState.isNear ? 0.32 : 0)) *
          (isShattering && shatterP >= 0.28 ? coreFade : 1);

        this.shrineEnergyMat.color.setHex(
          isShattering && shatterP < 0.28 ? 0xfef9c3 : fp > 0.01 ? shrineState.forgingTierHex : 0x5eead4
        );
        this.shrineEnergyMat.emissive.setHex(activeEmissive);
        this.shrineEnergyMat.emissiveIntensity =
          (0.58 + fp * 1.25 + chargeP * 3.8 + (shrineState.isNear ? 0.28 : 0)) *
          (isShattering && shatterP >= 0.28 ? ringFade : 1);

        for (let ci = 0; ci < this.shrineConduitCrystals.length; ci++) {
          const cr = this.shrineConduitCrystals[ci];
          const baseY = cr.userData.baseY as number;
          const phase = cr.userData.phase as number;
          cr.position.y =
            baseY + Math.sin(timeSec * 2.6 + phase) * 0.1 + fp * 0.28 + chargeP * 1.25;
          cr.rotation.y = timeSec * (1.2 + fp * 3.2 + overchargeSpin * 0.8) + phase;
          cr.scale.set(
            0.85 * ringFade * (1 + chargeP * 0.4),
            1.38 * ringFade * (1 + chargeP * 0.55),
            0.85 * ringFade * (1 + chargeP * 0.4)
          );
        }

        for (let si = 0; si < this.shrineOrbitShards.length; si++) {
          const sh = this.shrineOrbitShards[si];
          const orbAng = timeSec * (1.55 + fp * 4.5 + overchargeSpin) + (si * Math.PI) / 2;
          const orbR =
            1.06 +
            Math.sin(fp * Math.PI) * 0.42 +
            (isShattering ? chargeP * 1.5 + boomP * 9.5 : 0) +
            Math.sin(timeSec * 2.2 + si) * 0.08;
          const orbY = coreLift + Math.sin(timeSec * 2.8 + si * 1.57) * 0.34;
          sh.position.set(Math.cos(orbAng) * orbR, orbY, Math.sin(orbAng) * orbR);
          sh.rotation.set(timeSec * 2.4 + si, orbAng, timeSec * 1.7);
          sh.scale.setScalar(ringFade * (1 + fp * 0.28 + chargeP * 0.5));
        }

        for (let pi = 0; pi < this.shrineIntactPillars.length; pi++) {
          const pm = this.shrineIntactPillars[pi];
          const baseX = pm.userData.baseX as number;
          const baseZ = pm.userData.baseZ as number;
          const ang = pm.userData.ang as number;
          const yaw = pm.userData.yaw as number;
          if (isShattering) {
            if (shatterP < 0.28) {
              const pullIn = -chargeP * 0.34;
              pm.position.set(
                baseX + Math.cos(ang) * pullIn,
                0.42 + chargeP * 0.14,
                baseZ + Math.sin(ang) * pullIn
              );
              pm.rotation.set(chargeP * 0.28, yaw, 0);
              pm.scale.setScalar(1);
            } else {
              const blast = smoothStep01(0.28, 0.58, shatterP);
              pm.position.set(
                baseX + Math.cos(ang) * (blast * 3.85 - 0.34 * (1 - blast)),
                Math.max(0.14, 0.56 - blast * 0.42 + Math.sin(blast * Math.PI) * 0.85),
                baseZ + Math.sin(ang) * (blast * 3.85 - 0.34 * (1 - blast))
              );
              pm.rotation.set(-blast * 1.55, yaw, blast * 0.22 * (pi % 2 === 0 ? 1 : -1));
              pm.scale.setScalar(pillarFade);
            }
          } else {
            const recoil = Math.sin(fp * Math.PI * 4) * 0.075 * fp;
            pm.position.set(
              baseX + Math.cos(ang) * recoil,
              0.42 + Math.abs(recoil) * 0.5,
              baseZ + Math.sin(ang) * recoil
            );
            pm.rotation.set(-recoil * 0.85, yaw, 0);
            pm.scale.setScalar(1);
          }
        }
      }

      if (isShattering) {
        if (shatterP < 0.28) {
          // Beat 1: Implosion pressure halo + core swell + rising light
          const implodeR = Math.max(0.45, 7.2 * (1 - chargeP * chargeP));
          this.shrineShatterRingA.scale.set(implodeR, 1, implodeR);
          this.shrineShatterRingAMat.color.setHex(0x67e8f9);
          this.shrineShatterRingAMat.opacity = chargeP * 0.65;

          this.shrineShatterRingB.scale.setScalar(0.01);
          this.shrineShatterRingBMat.opacity = 0;

          const novaR = 0.65 + chargeP * 1.65;
          this.shrineShatterNova.scale.setScalar(novaR);
          this.shrineShatterNovaMat.color.setHex(chargeP > 0.68 ? 0xffffff : 0x67e8f9);
          this.shrineShatterNovaMat.opacity = chargeP * 0.58;

          this.shrineShatterBeam.scale.set(0.18 + chargeP * 0.28, 1, 0.18 + chargeP * 0.28);
          this.shrineShatterBeamMat.color.setHex(0x99f6e4);
          this.shrineShatterBeamMat.opacity = chargeP * chargeP * 0.48;

          const tScale = 1.4 + chargeP * 1.1;
          this.shrineShatterTorus.scale.setScalar(tScale);
          this.shrineShatterTorus.rotation.set(Math.PI * 0.34, timeSec * 4.2, timeSec * 1.8);
          this.shrineShatterTorusMat.color.setHex(0x38bdf8);
          this.shrineShatterTorusMat.opacity = chargeP * 0.55;

          this.shrineShatterLight.color.setHex(0x7dd3fc);
          this.shrineShatterLight.intensity = chargeP * chargeP * 9.5;
        } else {
          // Beat 2-4: Cataclysmic detonation + twin shockwaves + ascension beam + flash light
          const bFade = Math.max(0, 1 - smoothStep01(0.28, 0.74, shatterP));
          const bWide = Math.max(0.05, 2.85 * Math.pow(bFade, 0.75) + 0.15 * Math.exp(-boomP * 6));
          this.shrineShatterBeam.scale.set(bWide, 1, bWide);
          this.shrineShatterBeamMat.color.setHex(boomP < 0.16 ? 0xffffff : boomP < 0.38 ? 0x67e8f9 : 0xfde047);
          this.shrineShatterBeamMat.opacity = Math.min(0.95, bFade * 1.15);

          const novaExpand = 1.8 + Math.pow(boomP, 0.58) * 10.5;
          const novaFade = Math.max(0, 1 - smoothStep01(0.28, 0.54, shatterP));
          this.shrineShatterNova.scale.setScalar(novaExpand);
          this.shrineShatterNovaMat.color.setHex(boomP < 0.14 ? 0xffffff : boomP < 0.28 ? 0x38bdf8 : 0xfacc15);
          this.shrineShatterNovaMat.opacity = novaFade * 0.88;

          const rA = 0.8 + Math.pow(Math.min(1, boomP * 1.45), 0.62) * 26.0;
          const rAFade = Math.max(0, 1 - smoothStep01(0.28, 0.76, shatterP));
          this.shrineShatterRingA.scale.set(rA, 1, rA);
          this.shrineShatterRingAMat.color.setHex(boomP < 0.16 ? 0xffffff : 0x5eead4);
          this.shrineShatterRingAMat.opacity = rAFade * 0.92;

          const rBP = Math.max(0, Math.min(1, (shatterP - 0.36) / 0.56));
          const rB = 0.8 + Math.pow(rBP, 0.65) * 22.0;
          const rBFade = shatterP >= 0.36 ? Math.max(0, 1 - smoothStep01(0.36, 0.92, shatterP)) : 0;
          this.shrineShatterRingB.scale.set(rB, 1, rB);
          this.shrineShatterRingBMat.color.setHex(0xfde047);
          this.shrineShatterRingBMat.opacity = rBFade * 0.78;

          const tExp = 1.6 + Math.pow(Math.min(1, boomP * 1.5), 0.64) * 18.0;
          const tFade = Math.max(0, 1 - smoothStep01(0.28, 0.70, shatterP));
          this.shrineShatterTorus.scale.setScalar(tExp);
          this.shrineShatterTorus.rotation.set(Math.PI * 0.34 + boomP * 0.4, boomP * 1.8, 0.18);
          this.shrineShatterTorusMat.color.setHex(boomP < 0.18 ? 0xe0f2fe : 0x38bdf8);
          this.shrineShatterTorusMat.opacity = tFade * 0.88;

          this.shrineShatterLight.color.setHex(boomP < 0.2 ? 0xffffff : boomP < 0.45 ? 0x67e8f9 : 0xfde047);
          this.shrineShatterLight.intensity = 22.0 * Math.exp(-boomP * 4.2);

          // 48 angular obsidian rubble chunks exploding in parabolic arcs with double bounces
          for (let di = 0; di < 48; di++) {
            const hash = Math.sin(di * 12.9898 + 4.1414) * 43758.5453;
            const rnd = hash - Math.floor(hash);
            const a = (di / 48) * Math.PI * 2 + (rnd - 0.5) * 0.42;
            const spd = 4.2 + (di % 6) * 2.1 + rnd * 2.8;
            const t = boomP * 2.4;
            const fadeOut = 1 - smoothStep01(0.82, 0.99, shatterP);
            if (fadeOut <= 0.01) continue;
            const dist = spd * Math.min(t, 1.35 + (di % 3) * 0.18) * (1 - 0.18 * Math.min(1, t * 0.5));
            const dx = Math.cos(a) * dist;
            const dz = Math.sin(a) * dist;
            const vy0 = 7.6 + (di % 5) * 2.15 + rnd * 1.8;
            const g = 18.2;
            let dy = 2.15 + vy0 * t - 0.5 * g * t * t;
            if (dy < 0.18) {
              const tHit = (vy0 + Math.sqrt(vy0 * vy0 + 2 * g * 1.97)) / g;
              const over = Math.max(0, t - tHit);
              const bounce1 = over < 0.42 ? Math.sin((over / 0.42) * Math.PI) * (1.25 + rnd * 0.7) : 0;
              const bounce2 = over >= 0.42 && over < 0.68 ? Math.sin(((over - 0.42) / 0.26) * Math.PI) * 0.42 : 0;
              dy = 0.18 + bounce1 + bounce2;
            }
            _pos.set(shrineState.x + dx, dy, shrineState.z + dz);
            const spinT = Math.min(t, 1.35);
            _euler.set(spinT * (5.2 + rnd * 4) + di, spinT * (4.1 + rnd * 3.5) + di * 0.7, spinT * 3.8);
            _quat.setFromEuler(_euler);
            const ds = (0.55 + (di % 4) * 0.30 + rnd * 0.35) * fadeOut;
            _scale.setScalar(ds);
            _mat4.compose(_pos, _quat, _scale);
            this.shrineShatterDebrisPool.main.setMatrixAt(shatterDebrisCount, _mat4);
            this.shrineShatterDebrisPool.outline.setMatrixAt(shatterDebrisCount, _mat4);
            shatterDebrisCount++;
          }

          // 44 luminous cyan/gold/magenta crystalline shards & rising embers
          for (let ei = 0; ei < 44; ei++) {
            const hash = Math.sin(ei * 78.233 + 1.37) * 43758.5453;
            const rnd = hash - Math.floor(hash);
            const isEmber = ei >= 24;
            const a = (ei / 44) * Math.PI * 2 + rnd * 0.8 + (isEmber ? boomP * 1.4 : 0);
            const fadeOut = 1 - smoothStep01(isEmber ? 0.72 : 0.64, isEmber ? 0.99 : 0.92, shatterP);
            if (fadeOut <= 0.01) continue;
            if (isEmber) {
              const rad = 1.4 + rnd * 10.5 + boomP * 3.2;
              const ey = 0.4 + rnd * 2.5 + boomP * (6.5 + rnd * 9.5);
              _pos.set(shrineState.x + Math.cos(a) * rad, ey, shrineState.z + Math.sin(a) * rad);
              _euler.set(timeSec * 3.5 + ei, a, timeSec * 2.8);
              _quat.setFromEuler(_euler);
              const es = (0.45 + rnd * 0.65) * fadeOut;
              _scale.set(es, es * 1.6, es);
              _color.setHex(ei % 3 === 0 ? 0xfde047 : ei % 3 === 1 ? 0x5eead4 : 0xf0abfc);
            } else {
              const spd = 6.5 + rnd * 12.5;
              const t = boomP * 2.2;
              const rad = spd * t;
              const ey = Math.max(0.25, 2.35 + (6.8 + rnd * 5.2) * t - 6.8 * t * t);
              _pos.set(shrineState.x + Math.cos(a) * rad, ey, shrineState.z + Math.sin(a) * rad);
              _euler.set(t * 9.5 + ei, t * 7.2, t * 6.4);
              _quat.setFromEuler(_euler);
              const es = (0.65 + rnd * 0.85) * fadeOut;
              _scale.set(es * 0.65, es * 2.2, es * 0.65);
              _color.setHex(ei % 3 === 0 ? 0xffffff : ei % 3 === 1 ? 0x38bdf8 : 0xfde047);
            }
            _mat4.compose(_pos, _quat, _scale);
            this.shrineShatterEnergyPool.setMatrixAt(shatterEnergyCount, _mat4);
            this.shrineShatterEnergyPool.setColorAt(shatterEnergyCount, _color);
            shatterEnergyCount++;
          }
        }
      }

      if (ambShadowIdx < MAX_SHADOWS) {
        _pos.set(shrineState.x, 0.02, shrineState.z);
        _quat.identity();
        _scale.set(5.4, 1, 5.4);
        _mat4.compose(_pos, _quat, _scale);
        this.shadowPool.setMatrixAt(ambShadowIdx++, _mat4);
      }

      const drops = shrineState.drops;
      dropCount = Math.min(64, drops.length);
      for (let di = 0; di < dropCount; di++) {
        const d = drops[di];
        _pos.set(d.x, Math.max(0.46, d.y + 0.14), d.z);
        _quat.copy(this.camera.quaternion);
        _quatSpin.setFromAxisAngle(_forward, d.rotZ - d.rotX);
        _quat.multiply(_quatSpin);
        _scale.setScalar(d.scale);
        _mat4.compose(_pos, _quat, _scale);
        this.sanctuaryDropPool.setMatrixAt(di, _mat4);
        _color.setHex(d.tierHex);
        this.sanctuaryDropPool.setColorAt(di, _color);
        if (ambShadowIdx < MAX_SHADOWS) {
          const sh = Math.max(0.55, 1.05 - d.y * 0.08) * d.scale;
          _pos.set(d.x, 0.022, d.z);
          _quat.identity();
          _scale.set(sh, 1, sh);
          _mat4.compose(_pos, _quat, _scale);
          this.shadowPool.setMatrixAt(ambShadowIdx++, _mat4);
        }
      }
    } else {
      this.meritShrineGroup.visible = false;
      this.shrineShatterFxGroup.visible = false;
    }

    this.constellationStarPool.count = starIdx;
    this.constellationStarPool.instanceMatrix.needsUpdate = true;
    if (this.constellationStarPool.instanceColor) {
      this.constellationStarPool.instanceColor.needsUpdate = true;
    }
    this.syncPoolCounts(this.lockedSpherePool, lockedIdx);
    this.syncPoolCounts(this.weaponPlinthPool, plinthIdx, true);
    this.syncPoolCounts(this.weaponPylonSpirePool, spireIdx, true);
    this.syncInstancedMesh(this.weaponPylonHaloPool, haloIdx, true);
    this.syncPoolCounts(this.weaponCrystalPool, crystalIdx, true);
    this.syncPoolCounts(this.shrineShatterDebrisPool, shatterDebrisCount);
    this.syncInstancedMesh(this.shrineShatterEnergyPool, shatterEnergyCount, true);
    this.syncInstancedMesh(this.sanctuaryDropPool, dropCount, true);

    this.shadowPool.count = ambShadowIdx;
    this.dropShadowPool.count = 0;
    this.shadowPool.instanceMatrix.needsUpdate = true;

    this.constellationPulse = Math.max(0, this.constellationPulse - dt * 1.4);
    this.presentFrame(timeSec, 0.05 + this.constellationPulse);
  }

  renderCoopLobbyShowcase(
    timeSec: number,
    dt: number,
    biome: ClayBiome,
    avatar: {
      x: number;
      z: number;
      vx: number;
      vz: number;
      heading: number;
      moveAmt: number;
      colorId: TesseractColorId;
      materialId: TesseractMaterialId;
      energyColorId: EnergyColorId;
      playerScale: number;
      enchantEnabled: boolean;
      enchantColorId: EnchantmentColorId;
      slot: number;
      isReady: boolean;
      isHost: boolean;
      accountLevel: number;
    },
    remoteMembers: ReadonlyArray<{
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
    }>,
    arenaId: SpawnArenaId = 'base',
    isConnectingBurst = 0
  ): void {
    if (this.isContextUnavailable()) return;
    this.ensureGameplayPoolsReady();
    this.clearOverlayIfNeeded();

    const effectiveArena: SpawnArenaId = arenaId || 'base';
    this.applyBiome(biome, effectiveArena);
    this.applyEnergyColor(
      avatar.energyColorId,
      avatar.colorId,
      avatar.enchantColorId,
      avatar.enchantEnabled
    );

    const cw = Math.max(1, this.container.clientWidth);
    const ch = Math.max(1, this.container.clientHeight);
    const aspect = cw / ch;
    const lobbyHalfH = aspect < 1.15 ? Math.min(26, 15.5 / Math.max(0.56, aspect * 0.9)) : 15.5;
    this.updateFrustum(lobbyHalfH);

    this.fractureTimeUniform.value = timeSec;
    this.beamShaderMat.uniforms.uTime.value = timeSec;
    this.ringShaderMat.uniforms.uTime.value = timeSec;
    this.arcShaderMat.uniforms.uTime.value = timeSec;
    this.telegraphShaderMat.uniforms.uTime.value = timeSec;
    this.flareShaderMat.uniforms.uTime.value = timeSec;
    this.constellationStarMat.uniforms.uTime.value = timeSec;
    weaponChromaticUniforms.uTime.value = timeSec;
    this.applyFogBlend(0.32);

    const avX = avatar.x;
    const avZ = avatar.z;
    const safeLobbyDt = Math.min(0.05, Math.max(0.001, dt));
    this.camX = THREE.MathUtils.damp(this.camX, avX, 8.5, safeLobbyDt);
    this.camZ = THREE.MathUtils.damp(this.camZ, avZ, 8.5, safeLobbyDt);

    let lobbyFocusX = this.camX;
    let lobbyFocusZ = this.camZ;
    let lobbyYaw = 0;
    let lobbyElev = 0;
    if (this.cameraMode !== 'fixed') {
      const cin = this.cameraMode === 'cinematic' ? 1.4 : 1.0;
      const spd = Math.hypot(avatar.vx, avatar.vz);
      const spNorm = Math.min(1, spd / 10);
      const leadScale = spNorm > 0.04 ? (1.0 * cin * spNorm) / Math.max(0.01, spd) : 0;
      this.camLeadX = THREE.MathUtils.damp(this.camLeadX, avatar.vx * leadScale, 4.2, safeLobbyDt);
      this.camLeadZ = THREE.MathUtils.damp(this.camLeadZ, avatar.vz * leadScale, 4.2, safeLobbyDt);
      const latVel = (-avatar.vx + avatar.vz) * 0.70710678;
      this.camYawOffset = THREE.MathUtils.damp(
        this.camYawOffset,
        THREE.MathUtils.clamp(latVel * 0.0028 * cin, -0.036 * cin, 0.036 * cin),
        3.4,
        safeLobbyDt
      );
      this.camElevOffset = THREE.MathUtils.damp(
        this.camElevOffset,
        -0.75 * spNorm * cin,
        3.0,
        safeLobbyDt
      );
      lobbyFocusX += this.camLeadX;
      lobbyFocusZ += this.camLeadZ;
      lobbyYaw = this.camYawOffset;
      lobbyElev = this.camElevOffset;
    }

    const lobbyAz = Math.PI * 0.25 + lobbyYaw;
    const lobbyCamR = 59.39697;
    this.camera.up.set(0, 1, 0);
    this.camera.position.set(
      lobbyFocusX + Math.cos(lobbyAz) * lobbyCamR,
      38 + lobbyElev,
      lobbyFocusZ + Math.sin(lobbyAz) * lobbyCamR
    );
    this.camera.lookAt(lobbyFocusX, 0.35, lobbyFocusZ);
    this.camera.updateMatrixWorld();
    this.syncCameraProjectionBasis(lobbyFocusX, 0.35, lobbyFocusZ);

    this.keyLight.position.set(lobbyFocusX + 22, 38, lobbyFocusZ + 16);
    this.keyLight.target.position.set(lobbyFocusX, 0, lobbyFocusZ);
    this.abyssLight.position.set(avX, 8.5, avZ);
    this.tesseractEnergyLight.position.set(avX, 2.0, avZ);
    this.tesseractLightHalo.position.set(avX, 0.042, avZ);
    this.tesseractLightHalo.visible = true;
    this.tesseractLightHaloMat.uniforms.uTime.value = timeSec;

    this.advanceQualitySmoothing(dt, effectiveArena);
    this.floorMesh.visible = true;
    this.floorMesh.position.set(lobbyFocusX, 0, lobbyFocusZ);
    const tileWorldSize = 240 / (this.floorTex.repeat.x || 14);
    this.floorTex.offset.set(lobbyFocusX / tileWorldSize, -lobbyFocusZ / tileWorldSize);
    this.floorHoleUniforms.uHolesEnabled.value = 0;
    this.floorHoleUniforms.uHoleTime.value = timeSec;
    this.fogOverlayMat.uniforms.uTime.value = timeSec;
    this.fogOverlayMat.uniforms.uCamOffset.value.set(lobbyFocusX, lobbyFocusZ);
    this.fogOverlayMesh.position.set(lobbyFocusX, 3.8, lobbyFocusZ);
    this.fogOverlayMesh.visible = this.smoothFogQualityFactor > 0.015;

    // Clear combat spires and monsters in the waiting lobby
    this.syncPoolCounts(this.pillarPool, 0);
    this.syncPoolCounts(this.spirePool, 0);
    this.syncPoolCounts(this.anchorPool, 0);
    this.syncPoolCounts(this.tetraPropPool, 0);
    this.syncPoolCounts(this.torusPropPool, 0);
    this.syncPoolCounts(this.hourglassPropPool, 0);
    this.syncPoolCounts(this.tallColumnPool, 0);
    this.syncPoolCounts(this.solidPyramidPool, 0);
    this.syncPoolCounts(this.solidTorusPool, 0);
    this.syncPoolCounts(this.solidOctaPool, 0);
    if (this.meritShrineGroup) this.meritShrineGroup.visible = false;
    if (this.sanctuaryDropPool) this.syncInstancedMesh(this.sanctuaryDropPool, 0);
    if (this.shrineShatterDebrisPool) this.syncPoolCounts(this.shrineShatterDebrisPool, 0);
    if (this.shrineShatterEnergyPool) this.syncInstancedMesh(this.shrineShatterEnergyPool, 0);
    this.clearGameplayWorldPools();
    (Object.keys(this.enemyPools) as StandardEnemyKind[]).forEach((kind) => {
      this.syncPoolCounts(this.enemyPools[kind], 0);
    });

    let ambShadowIdx = 0;
    let plinthIdx = 0;
    let spireIdx = 0;
    let crystalIdx = 0;
    let haloIdx = 0;

    const accentByArena: Record<SpawnArenaId, number> = {
      base: 0x2563eb,
      fog_desert: 0xd97706,
      abyss: 0x6366f1,
      colossal_island: 0x059669,
      columns_zone: 0xe11d48,
      hourglass_sanctum: 0xd4af37,
    };
    const arenaAccentHex = accentByArena[effectiveArena] ?? 0x38bdf8;

    // 0. Lazy-build Circular Walkable Sanctuary Ring (r = 15.5m) & Prismatic Bifrost Arrival Pillar
    if (!this.lobbySanctuaryGroup) {
      const sGroup = new THREE.Group();
      const ringGeo = new THREE.RingGeometry(15.22, 15.86, 72);
      ringGeo.rotateX(-Math.PI * 0.5);
      const ringMat = new THREE.MeshBasicMaterial({
        color: arenaAccentHex,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const outerRing = new THREE.Mesh(ringGeo, ringMat);
      outerRing.position.y = 0.055;
      sGroup.add(outerRing);

      // Subtle translucent sanctuary floor tint disc inside the walkable circle
      const discGeo = new THREE.CircleGeometry(15.22, 72);
      discGeo.rotateX(-Math.PI * 0.5);
      const discMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.06,
        depthWrite: false,
      });
      const discMesh = new THREE.Mesh(discGeo, discMat);
      discMesh.position.y = 0.04;
      sGroup.add(discMesh);

      // Crisp inner ring connecting the 9 pedestal slots (r = 8.5m)
      const innerGeo = new THREE.RingGeometry(8.38, 8.62, 64);
      innerGeo.rotateX(-Math.PI * 0.5);
      const innerMat = new THREE.MeshBasicMaterial({
        color: 0x0e0e10,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const innerRing = new THREE.Mesh(innerGeo, innerMat);
      innerRing.position.y = 0.052;
      sGroup.add(innerRing);

      // Vertical prismatic Bifrost arrival beam (7 layered translucent rainbow cylinders)
      const beamGroup = new THREE.Group();
      const bifrostColors = [
        0xffffff,
        0x38bdf8,
        0x22c55e,
        0xfacc15,
        0xf97316,
        0xef4444,
        0xa855f7,
      ];
      const layers: THREE.Mesh[] = [];
      for (let b = 0; b < bifrostColors.length; b++) {
        const radiusTop = 0.55 + b * 0.34;
        const radiusBot = 0.72 + b * 0.4;
        const cylGeo = new THREE.CylinderGeometry(radiusTop, radiusBot, 42, 20, 1, true);
        const cylMat = new THREE.MeshBasicMaterial({
          color: bifrostColors[b],
          transparent: true,
          opacity: b === 0 ? 0.58 : 0.24,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(cylGeo, cylMat);
        mesh.position.y = 21;
        beamGroup.add(mesh);
        layers.push(mesh);
      }

      const shockGeo = new THREE.RingGeometry(1.1, 2.5, 48);
      shockGeo.rotateX(-Math.PI * 0.5);
      const shockMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const shockRing = new THREE.Mesh(shockGeo, shockMat);
      shockRing.position.y = 0.14;
      beamGroup.add(shockRing);

      sGroup.add(beamGroup);
      this.scene.add(sGroup);
      this.lobbySanctuaryGroup = sGroup;
      this.lobbyBifrostBeamGroup = beamGroup;
      this.lobbySanctuaryRingMat = ringMat;
      this.lobbyBifrostLayers = layers;
      this.lobbyBifrostShockRing = shockRing;
    }

    this.lobbySanctuaryGroup.visible = true;
    if (this.lobbySanctuaryRingMat) {
      this.lobbySanctuaryRingMat.color.setHex(arenaAccentHex);
      this.lobbySanctuaryRingMat.opacity = 0.58 + Math.sin(timeSec * 2.2) * 0.12;
    }

    // Smoothly raise/collapse the prismatic Bifrost arrival beam during player connection
    const targetBurst = THREE.MathUtils.clamp(isConnectingBurst, 0, 1);
    this.lobbyBifrostBurstSmooth = THREE.MathUtils.damp(
      this.lobbyBifrostBurstSmooth,
      targetBurst,
      targetBurst > this.lobbyBifrostBurstSmooth ? 12.0 : 4.2,
      safeLobbyDt
    );
    if (this.lobbyBifrostBeamGroup) {
      const bAmt = this.lobbyBifrostBurstSmooth;
      if (bAmt > 0.015) {
        this.lobbyBifrostBeamGroup.visible = true;
        this.lobbyBifrostBeamGroup.position.set(0, 0, 0);
        this.lobbyBifrostBeamGroup.rotation.y = timeSec * 1.45;
        for (let i = 0; i < this.lobbyBifrostLayers.length; i++) {
          const layer = this.lobbyBifrostLayers[i];
          const shimmer = 1.0 + Math.sin(timeSec * (6.5 + i * 1.3) + i) * 0.12;
          const xz = (0.25 + bAmt * 0.85) * shimmer;
          layer.scale.set(xz, 1, xz);
          const lMat = layer.material as THREE.MeshBasicMaterial;
          lMat.opacity = (i === 0 ? 0.56 : 0.22) * bAmt;
        }
        if (this.lobbyBifrostShockRing) {
          const wave = (timeSec * 1.8) % 1.0;
          const rScale = 0.75 + wave * 3.8;
          this.lobbyBifrostShockRing.scale.set(rScale, 1, rScale);
          (this.lobbyBifrostShockRing.material as THREE.MeshBasicMaterial).opacity =
            (1 - wave) * 0.65 * bAmt;
        }
      } else {
        this.lobbyBifrostBeamGroup.visible = false;
      }
    }

    // 1. Multi-Tiered Central Ceremonial Launch Dais at (0, 0)
    const daisTiers = [
      { y: 0.14, sx: 4.5, sy: 0.55, sz: 4.5, hex: 0x18181b },
      { y: 0.42, sx: 3.1, sy: 0.46, sz: 3.1, hex: 0x27272a },
      { y: 0.66, sx: 1.75, sy: 0.36, sz: 1.75, hex: arenaAccentHex },
    ];
    for (const tier of daisTiers) {
      _pos.set(0, tier.y, 0);
      _quat.identity();
      _scale.set(tier.sx, tier.sy, tier.sz);
      _mat4.compose(_pos, _quat, _scale);
      this.weaponPlinthPool.main.setMatrixAt(plinthIdx, _mat4);
      this.weaponPlinthPool.outline.setMatrixAt(plinthIdx, _mat4);
      _color.setHex(tier.hex);
      this.weaponPlinthPool.main.setColorAt(plinthIdx++, _color);
    }

    // 4 Cardinal architectural buttress spires anchored around the central dais
    for (let c = 0; c < 4 && spireIdx < 28; c++) {
      const ca = (c / 4) * Math.PI * 2 + Math.PI * 0.25;
      const cx = Math.cos(ca) * 4.4;
      const cz = Math.sin(ca) * 4.4;
      _pos.set(cx, 0.85, cz);
      _quat.setFromAxisAngle(_up, -ca);
      _scale.set(0.95, 1.15, 0.95);
      _mat4.compose(_pos, _quat, _scale);
      this.weaponPylonSpirePool.main.setMatrixAt(spireIdx, _mat4);
      this.weaponPylonSpirePool.outline.setMatrixAt(spireIdx, _mat4);
      _color.setHex(0x3f3f46);
      this.weaponPylonSpirePool.main.setColorAt(spireIdx++, _color);
    }

    // Monumental hovering monolith crystal core above the dais
    const apexHoverY = 2.95 + Math.sin(timeSec * 2.0) * 0.22;
    _pos.set(0, apexHoverY, 0);
    _euler.set(Math.sin(timeSec * 0.9) * 0.08, timeSec * 0.72, Math.cos(timeSec * 0.7) * 0.06);
    _quat.setFromEuler(_euler);
    _scale.set(1.55, 3.05, 1.55);
    _mat4.compose(_pos, _quat, _scale);
    this.weaponCrystalPool.main.setMatrixAt(crystalIdx, _mat4);
    this.weaponCrystalPool.outline.setMatrixAt(crystalIdx, _mat4);
    _color.setHex(arenaAccentHex);
    this.weaponCrystalPool.main.setColorAt(crystalIdx++, _color);

    // 2 Counter-rotating gyroscopic halo rings around the floating monolith crystal
    for (let g = 0; g < 2 && haloIdx < 48; g++) {
      const sign = g === 0 ? 1 : -1;
      _pos.set(0, apexHoverY, 0);
      _euler.set(sign * Math.PI * 0.34 + Math.sin(timeSec * 1.1 + g) * 0.14, timeSec * 0.85 * sign, sign * 0.24);
      _quat.setFromEuler(_euler);
      const r = g === 0 ? 1.85 : 1.38;
      _scale.set(r, r, 1.0);
      _mat4.compose(_pos, _quat, _scale);
      this.weaponPylonHaloPool.setMatrixAt(haloIdx, _mat4);
      _color.setHex(g === 0 ? 0xffffff : arenaAccentHex);
      this.weaponPylonHaloPool.setColorAt(haloIdx++, _color);
    }

    // 4 Orbiting satellite crystal shards circling the monolith core
    for (let s = 0; s < 4 && crystalIdx < 96; s++) {
      const sa = timeSec * 0.95 + (s / 4) * Math.PI * 2;
      const sr = 2.65 + Math.sin(timeSec * 1.7 + s * 1.5) * 0.18;
      const sy = apexHoverY + Math.sin(timeSec * 2.4 + s * 1.6) * 0.42;
      _pos.set(Math.cos(sa) * sr, sy, Math.sin(sa) * sr);
      _euler.set(timeSec * 1.4 + s, sa, timeSec * 0.9);
      _quat.setFromEuler(_euler);
      _scale.set(0.38, 0.72, 0.38);
      _mat4.compose(_pos, _quat, _scale);
      this.weaponCrystalPool.main.setMatrixAt(crystalIdx, _mat4);
      this.weaponCrystalPool.outline.setMatrixAt(crystalIdx, _mat4);
      _color.setHex(s % 2 === 0 ? 0xf8fafc : arenaAccentHex);
      this.weaponCrystalPool.main.setColorAt(crystalIdx++, _color);
    }

    // 3 Flat concentric ground launch rings laid cleanly on the XZ plane (rotated PI/2 around X!)
    for (let ringIdx = 0; ringIdx < 3 && haloIdx < 48; ringIdx++) {
      const pulsePhase = ((timeSec * 0.42 + ringIdx / 3) % 1.0);
      const ringRadius = ringIdx === 0 ? 4.95 : ringIdx === 1 ? 7.35 : 3.4 + pulsePhase * 5.4;
      _pos.set(0, ringIdx === 2 ? 0.12 : 0.08, 0);
      _euler.set(Math.PI * 0.5, 0, 0);
      _quat.setFromEuler(_euler);
      _scale.set(ringRadius, ringRadius, 0.55);
      _mat4.compose(_pos, _quat, _scale);
      this.weaponPylonHaloPool.setMatrixAt(haloIdx, _mat4);
      _color.setHex(ringIdx === 1 ? 0x18181b : arenaAccentHex);
      this.weaponPylonHaloPool.setColorAt(haloIdx++, _color);
    }

    // Dais shadow
    if (ambShadowIdx < MAX_SHADOWS) {
      _pos.set(0, 0.02, 0);
      _quat.identity();
      _scale.set(6.4, 1, 6.4);
      _mat4.compose(_pos, _quat, _scale);
      this.shadowPool.setMatrixAt(ambShadowIdx++, _mat4);
    }

    // 2. 9 Sculpted Double-Tier Member Slot Pedestals on an 8.5m perimeter circle
    for (let slot = 1; slot <= 9; slot++) {
      const ang = ((slot - 1) / 9) * Math.PI * 2;
      const px = Math.cos(ang) * 8.5;
      const pz = Math.sin(ang) * 8.5;

      const isMe = avatar.slot === slot;
      const peer = remoteMembers.find((m) => m.slot === slot);
      const isOccupied = isMe || Boolean(peer?.connected);
      const isReady = isMe ? avatar.isReady : Boolean(peer?.isReady);
      const isHost = isMe ? avatar.isHost : Boolean(peer?.isHost);

      const pedestalHex = !isOccupied
        ? 0x52525b
        : isHost
          ? 0xf59e0b
          : isReady
            ? 0x10b981
            : 0x38bdf8;

      // Lower dark slate architectural base
      if (plinthIdx < 28) {
        _pos.set(px, 0.1, pz);
        _quat.identity();
        _scale.set(isOccupied ? 1.55 : 1.28, 0.34, isOccupied ? 1.55 : 1.28);
        _mat4.compose(_pos, _quat, _scale);
        this.weaponPlinthPool.main.setMatrixAt(plinthIdx, _mat4);
        this.weaponPlinthPool.outline.setMatrixAt(plinthIdx, _mat4);
        _color.setHex(0x18181b);
        this.weaponPlinthPool.main.setColorAt(plinthIdx++, _color);
      }

      // Upper colored status inlay cap
      if (plinthIdx < 28) {
        _pos.set(px, 0.24, pz);
        _quat.identity();
        _scale.set(isOccupied ? 1.16 : 0.88, 0.18, isOccupied ? 1.16 : 0.88);
        _mat4.compose(_pos, _quat, _scale);
        this.weaponPlinthPool.main.setMatrixAt(plinthIdx, _mat4);
        this.weaponPlinthPool.outline.setMatrixAt(plinthIdx, _mat4);
        _color.setHex(pedestalHex);
        this.weaponPlinthPool.main.setColorAt(plinthIdx++, _color);
      }

      // Flat XZ glowing beacon ring around occupied slots
      if (isOccupied && haloIdx < 48) {
        const pulse = 1.68 + Math.sin(timeSec * 3.4 + slot) * 0.12;
        _pos.set(px, 0.08, pz);
        _euler.set(Math.PI * 0.5, 0, 0);
        _quat.setFromEuler(_euler);
        _scale.set(pulse, pulse, 0.72);
        _mat4.compose(_pos, _quat, _scale);
        this.weaponPylonHaloPool.setMatrixAt(haloIdx, _mat4);
        _color.setHex(pedestalHex);
        this.weaponPylonHaloPool.setColorAt(haloIdx++, _color);
      }

      // Subtle floating marker crystal above empty slots so the circle reads cleanly
      if (!isOccupied && crystalIdx < 96) {
        _pos.set(px, 0.92 + Math.sin(timeSec * 1.8 + slot * 0.8) * 0.1, pz);
        _quat.setFromAxisAngle(_up, timeSec * 0.6 + slot);
        _scale.set(0.24, 0.42, 0.24);
        _mat4.compose(_pos, _quat, _scale);
        this.weaponCrystalPool.main.setMatrixAt(crystalIdx, _mat4);
        this.weaponCrystalPool.outline.setMatrixAt(crystalIdx, _mat4);
        _color.setHex(0x94a3b8);
        this.weaponCrystalPool.main.setColorAt(crystalIdx++, _color);
      }

      if (ambShadowIdx < MAX_SHADOWS) {
        _pos.set(px, 0.02, pz);
        _quat.identity();
        _scale.set(isOccupied ? 2.15 : 1.7, 1, isOccupied ? 2.15 : 1.7);
        _mat4.compose(_pos, _quat, _scale);
        this.shadowPool.setMatrixAt(ambShadowIdx++, _mat4);
      }
    }

    // 3. 8 Outer Architectural Monolith Obelisks framing the circular Sanctuary plaza (r = 16.5m)
    for (let ob = 0; ob < 8; ob++) {
      const oa = (ob / 8) * Math.PI * 2 + Math.PI * 0.125;
      const ox = Math.cos(oa) * 16.5;
      const oz = Math.sin(oa) * 16.5;
      const obH = ob % 2 === 0 ? 3.2 : 2.35;
      if (spireIdx < 28) {
        _pos.set(ox, obH * 0.72, oz);
        _quat.setFromAxisAngle(_up, -oa);
        _scale.set(1.25, obH, 1.25);
        _mat4.compose(_pos, _quat, _scale);
        this.weaponPylonSpirePool.main.setMatrixAt(spireIdx, _mat4);
        this.weaponPylonSpirePool.outline.setMatrixAt(spireIdx, _mat4);
        _color.setHex(ob % 2 === 0 ? 0x18181b : 0x3f3f46);
        this.weaponPylonSpirePool.main.setColorAt(spireIdx++, _color);
      }
      if (crystalIdx < 96 && ob % 2 === 0) {
        _pos.set(ox, obH * 1.48 + 0.65 + Math.sin(timeSec * 1.5 + ob) * 0.16, oz);
        _quat.setFromAxisAngle(_up, timeSec * 0.5 + ob);
        _scale.set(0.45, 0.9, 0.45);
        _mat4.compose(_pos, _quat, _scale);
        this.weaponCrystalPool.main.setMatrixAt(crystalIdx, _mat4);
        this.weaponCrystalPool.outline.setMatrixAt(crystalIdx, _mat4);
        _color.setHex(arenaAccentHex);
        this.weaponCrystalPool.main.setColorAt(crystalIdx++, _color);
      }
      if (ambShadowIdx < MAX_SHADOWS) {
        _pos.set(ox, 0.02, oz);
        _quat.identity();
        _scale.set(2.4, 1, 2.4);
        _mat4.compose(_pos, _quat, _scale);
        this.shadowPool.setMatrixAt(ambShadowIdx++, _mat4);
      }
    }

    // 3. Local Player 4D Tesseract
    this.tesseractGroup.visible = true;
    this.updateHollowTesseract(
      avX,
      avZ,
      timeSec,
      avatar.heading,
      1,
      false,
      avatar.playerScale,
      avatar.colorId,
      avatar.materialId,
      avatar.energyColorId,
      false,
      0,
      0,
      dt,
      avatar.enchantEnabled,
      avatar.enchantColorId,
      false,
      0,
      0,
      false
    );

    // 4. Remote Allies 4D Tesseracts (Complete Local-Parity PBR + Glint Shader + Joints + Aura)
    let allyEdgeIdx = 0;
    let allyShieldIdx = 0;
    let lobbySkinSlotUsed = 0;
    const maxRemotes = Math.min(MAX_COOP_ALLIES, remoteMembers.length);

    for (let rIdx = 0; rIdx < maxRemotes; rIdx++) {
      const rp = remoteMembers[rIdx];
      if (!rp.connected) continue;

      const aXW = timeSec * 0.85 + rp.slot * 0.7;
      const aZW = timeSec * 0.58 + rp.slot * 0.45;
      const aXY = rp.renderHeading * 0.35 + timeSec * 0.32;
      const cXW = Math.cos(aXW);
      const sXW = Math.sin(aXW);
      const cZW = Math.cos(aZW);
      const sZW = Math.sin(aZW);
      const cXY = Math.cos(aXY);
      const sXY = Math.sin(aXY);
      const baseScale = 0.68;
      const bobY = 1.58 + Math.sin(timeSec * 3.1 + rp.slot) * 0.08;

      for (let vIdx = 0; vIdx < 16; vIdx++) {
        const v = TESSERACT_VERTS_4D[vIdx];
        let x = v[0];
        let y = v[1];
        let z = v[2];
        let w = v[3];
        const x1 = x * cXW - w * sXW;
        w = x * sXW + w * cXW;
        x = x1;
        const z1 = z * cZW - w * sZW;
        w = z * sZW + w * cZW;
        z = z1;
        const x2 = x * cXY - y * sXY;
        y = x * sXY + y * cXY;
        x = x2;
        const persp = (2.75 / (2.75 - w * 0.85)) * baseScale;
        this.coopAllyProjected4D[vIdx].set(
          rp.renderX + x * persp,
          bobY + y * persp * 0.92,
          rp.renderZ + z * persp
        );
      }

      const res = this.renderCoopAllySkinSlot(
        lobbySkinSlotUsed,
        timeSec,
        0.102,
        rp.colorId,
        rp.materialId,
        rp.energyColorId,
        Boolean(rp.enchantEnabled),
        rp.enchantColorId,
        {
          isGhost: false,
          isShield: false,
          isDodging: false,
          inZapFlash: false,
          allyEdgeIdx,
          allyShieldIdx,
        }
      );
      lobbySkinSlotUsed++;
      allyEdgeIdx = res.allyEdgeIdx;
      allyShieldIdx = res.allyShieldIdx;

      if (ambShadowIdx < MAX_SHADOWS) {
        _pos.set(rp.renderX, 0.02, rp.renderZ);
        _quat.identity();
        _scale.set(2.3, 1, 2.3);
        _mat4.compose(_pos, _quat, _scale);
        this.shadowPool.setMatrixAt(ambShadowIdx++, _mat4);
      }
    }

    for (let s = lobbySkinSlotUsed; s < this.coopAllySkinMeshes.length; s++) {
      this.coopAllySkinMeshes[s].count = 0;
      this.coopAllyJointMeshes[s].count = 0;
      this.coopAllyEnchantAuraMeshes[s].count = 0;
    }
    this.syncInstancedMesh(this.coopAllyEdgeInst, 0, true);
    this.syncInstancedMesh(this.coopAllyInnerInst, allyEdgeIdx, true);
    this.syncInstancedMesh(this.coopAllyShieldInst, allyShieldIdx, true);

    this.syncPoolCounts(this.weaponPlinthPool, plinthIdx, true);
    this.syncPoolCounts(this.weaponPylonSpirePool, spireIdx, true);
    this.syncPoolCounts(this.weaponCrystalPool, crystalIdx, true);
    this.syncInstancedMesh(this.weaponPylonHaloPool, haloIdx, true);

    this.shadowPool.count = ambShadowIdx;
    this.dropShadowPool.count = 0;
    this.shadowPool.instanceMatrix.needsUpdate = true;

    this.presentFrame(timeSec, 0.05);
  }

  public projectCoopLobbyLabels(
    localMember: {
      slot: number;
      pseudo: string;
      accountLevel: number;
      isHost: boolean;
      isReady: boolean;
      x: number;
      z: number;
      energyColorId: EnergyColorId;
    },
    remoteMembers: ReadonlyArray<{
      slot: number;
      pseudo: string;
      accountLevel: number;
      isHost: boolean;
      isReady: boolean;
      connected: boolean;
      renderX: number;
      renderZ: number;
      energyColorId: EnergyColorId;
    }>,
    outLabels: ProjectedPlayerLabel[]
  ): number {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w <= 0 || h <= 0) return 0;
    this.camera.updateMatrixWorld();

    let count = 0;
    const writeEntry = (
      slot: number,
      pseudo: string,
      wx: number,
      wy: number,
      wz: number,
      energyCss: string,
      isLocal: boolean,
      accountLevel: number,
      isHost: boolean,
      isReady: boolean
    ) => {
      _pos.set(wx, wy, wz).project(this.camera);
      const sx = (_pos.x * 0.5 + 0.5) * w;
      const sy = (-_pos.y * 0.5 + 0.5) * h;
      const visible = _pos.z <= 1 && sx >= -80 && sx <= w + 80 && sy >= -50 && sy <= h + 50;
      let target = outLabels[count];
      if (!target) {
        target = {
          slot,
          pseudo,
          screenX: sx,
          screenY: sy,
          visible,
          status: 'alive',
          ghostRemainSec: 0,
          hpPct: 100,
          tetherPct: 0,
          energyCss,
          isLocal,
          accountLevel,
          isHost,
          isReady,
        };
        outLabels[count] = target;
      } else {
        target.slot = slot;
        target.pseudo = pseudo;
        target.screenX = sx;
        target.screenY = sy;
        target.visible = visible;
        target.status = 'alive';
        target.ghostRemainSec = 0;
        target.hpPct = 100;
        target.tetherPct = 0;
        target.energyCss = energyCss;
        target.isLocal = isLocal;
        target.accountLevel = accountLevel;
        target.isHost = isHost;
        target.isReady = isReady;
      }
      count++;
    };

    // 1. Local member
    writeEntry(
      localMember.slot,
      localMember.pseudo,
      localMember.x,
      2.65,
      localMember.z,
      getEnergyColorDef(localMember.energyColorId).css,
      true,
      localMember.accountLevel,
      localMember.isHost,
      localMember.isReady
    );

    // 2. Remote members
    for (let i = 0; i < remoteMembers.length && count < 9; i++) {
      const rm = remoteMembers[i];
      if (!rm.connected) continue;
      writeEntry(
        rm.slot,
        rm.pseudo,
        rm.renderX,
        2.65,
        rm.renderZ,
        getEnergyColorDef(rm.energyColorId).css,
        false,
        rm.accountLevel,
        rm.isHost,
        rm.isReady
      );
    }

    return count;
  }

  renderTitleShowcase(
    timeSec: number,
    dt: number,
    colorId: TesseractColorId = 'obsidian',
    materialId: TesseractMaterialId = 'matte_clay',
    energyColorId: EnergyColorId = 'prism_classic',
    arenaId: SpawnArenaId = 'base',
    arenaSeed = 1337,
    playerScale = 1,
    enchantEnabled = false,
    enchantColorId: EnchantmentColorId = 'arcane_violet'
  ): void {
    if (this.isContextUnavailable()) return;
    this.clearOverlayIfNeeded();
    this.lastTitleTimeSec = timeSec;
    this.updateFrustum(this.computeGameplayHalfH());
    this.applyEnergyColor(energyColorId, colorId, enchantColorId, enchantEnabled);

    this.fractureTimeUniform.value = timeSec;
    if (this.bootStage >= 2) {
      this.beamShaderMat.uniforms.uTime.value = timeSec;
      this.ringShaderMat.uniforms.uTime.value = timeSec;
      this.arcShaderMat.uniforms.uTime.value = timeSec;
      this.telegraphShaderMat.uniforms.uTime.value = timeSec;
      this.flareShaderMat.uniforms.uTime.value = timeSec;
    }
    this.fogOverlayMat.uniforms.uTime.value = timeSec;
    this.fogOverlayMat.uniforms.uCamOffset.value.set(0, 0);
    this.fogOverlayMesh.position.set(0, 3.8, 0);
    if (this.bootStage >= 3) {
      this.constellationStarPool.count = 0;
      this.syncPoolCounts(this.lockedSpherePool, 0);
      this.syncPoolCounts(this.weaponPlinthPool, 0);
      this.syncPoolCounts(this.weaponPylonSpirePool, 0);
      this.syncInstancedMesh(this.weaponPylonHaloPool, 0);
      this.syncPoolCounts(this.weaponCrystalPool, 0);
      if (this.meritShrineGroup) this.meritShrineGroup.visible = false;
      if (this.lobbySanctuaryGroup) this.lobbySanctuaryGroup.visible = false;
      if (this.sanctuaryDropPool) this.syncInstancedMesh(this.sanctuaryDropPool, 0);
      if (this.shrineShatterDebrisPool) this.syncPoolCounts(this.shrineShatterDebrisPool, 0);
      if (this.shrineShatterEnergyPool) this.syncInstancedMesh(this.shrineShatterEnergyPool, 0);
    }
    weaponChromaticUniforms.uTime.value = timeSec;

    // Smoothly clear fog when returning to the main menu
    this.fogBlend = Math.max(0, this.fogBlend - dt * 1.4);
    this.applyFogBlend(this.fogBlend);
    this.updateMapStyleDecor(timeSec, 0, 0);

    // Exact in-game isometric camera framing & lighting at origin so Play transition has zero snap
    this.camX = 0;
    this.camZ = 0;
    this.resetDynamicCameraRig();
    this.camera.up.set(0, 1, 0);
    this.camera.position.set(42, 38, 42);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld();
    this.syncCameraProjectionBasis(0, 0, 0);

    this.keyLight.position.set(22, 38, 16);
    this.keyLight.target.position.set(0, 0, 0);
    this.abyssLight.position.set(0, 6.8, 0);
    this.tesseractEnergyLight.position.set(0, 2.0, 0);
    this.tesseractLightHalo.position.set(0, 0.042, 0);
    this.tesseractLightHalo.visible = true;
    this.tesseractLightHaloMat.uniforms.uTime.value = timeSec;

    if (arenaId === 'abyss') {
      const pPal = getEnergyColorDef(energyColorId).palette;
      _abyssColTmp.setHex(pPal.primaryHex).lerp(_introWhiteCol, 0.42);
      abyssLightUniforms.uAbyssMode.value = 1.0;
      abyssLightUniforms.uAbyssLights.value[0].set(0, 0, 15.0, 1.38);
      abyssLightUniforms.uAbyssLightColors.value[0].set(_abyssColTmp.r, _abyssColTmp.g, _abyssColTmp.b);
      abyssLightUniforms.uAbyssLightCount.value = 1;
    } else {
      abyssLightUniforms.uAbyssMode.value = 0.0;
      abyssLightUniforms.uAbyssLightCount.value = 0;
    }

    this.advanceQualitySmoothing(dt, arenaId);
    this.floorMesh.visible = true;
    this.fogOverlayMesh.visible =
      this.smoothFogQualityFactor > 0.015 &&
      (this.fogOverlayMat.uniforms.uFogReveal.value > 0.002 ||
        this.fogOverlayMat.uniforms.uDensity.value > 0.002);
    this.floorMesh.position.set(0, 0, 0);
    this.floorTex.offset.set(0, 0);
    this.floorHoleUniforms.uHolesEnabled.value = arenaId === 'colossal_island' ? 1 : 0;
    this.floorHoleUniforms.uHoleTime.value = timeSec;
    if (arenaId === 'colossal_island') {
      const hOff = getColossalHoleSeedOffset(arenaSeed);
      this.floorHoleUniforms.uHoleOffset.value.set(hOff.ox, hOff.oz);
    }
    this.updateArchitecturalPlinths(0, 0, arenaId, arenaSeed);

    this.tesseractGroup.visible = true;
    this.updateHollowTesseract(
      0,
      0,
      timeSec,
      0,
      1,
      false,
      playerScale,
      colorId,
      materialId,
      energyColorId,
      false,
      0,
      0,
      dt,
      enchantEnabled,
      enchantColorId,
      false,
      0,
      0,
      false
    );
    this.clearGameplayWorldPools();

    // No orbiting shapes or black drops around the central Tesseract
    if (this.bootStage >= 1) {
      (Object.keys(this.enemyPools) as StandardEnemyKind[]).forEach((kind) => {
        this.syncPoolCounts(this.enemyPools[kind], 0);
      });
    }

    this.presentFrame(timeSec, 0.0);
  }

  /**
   * Renders a pure dark void curtain (#050508) before the player clicks "Commencer".
   */
  renderVoidCurtain(): void {
    if (this.isContextUnavailable()) return;
    this.clearOverlayIfNeeded();
    this.currentBiomeId = '';
    // Keep scene.fog as a persistent THREE.Fog instance (far past frustum) so Three.js never recompiles USE_FOG shaders mid-cinematic
    this.setSceneFogAndBg(0x050508, 9000, 10000);
    this.floorMesh.visible = false;
    this.fogOverlayMesh.visible = false;
    this.tesseractGroup.visible = false;
    if (this.bootStage >= 3) {
      this.constellationStarPool.count = 0;
      this.syncPoolCounts(this.lockedSpherePool, 0);
      this.syncPoolCounts(this.weaponPlinthPool, 0);
      this.syncPoolCounts(this.weaponCrystalPool, 0);
      if (this.meritShrineGroup) this.meritShrineGroup.visible = false;
      if (this.sanctuaryDropPool) this.syncInstancedMesh(this.sanctuaryDropPool, 0);
      if (this.shrineShatterDebrisPool) this.syncPoolCounts(this.shrineShatterDebrisPool, 0);
      if (this.shrineShatterEnergyPool) this.syncInstancedMesh(this.shrineShatterEnergyPool, 0);
    }
    this.syncPoolCounts(this.pillarPool, 0);
    this.syncPoolCounts(this.spirePool, 0);
    this.syncPoolCounts(this.anchorPool, 0);
    this.syncPoolCounts(this.tetraPropPool, 0);
    this.syncPoolCounts(this.torusPropPool, 0);
    this.syncPoolCounts(this.hourglassPropPool, 0);
    this.syncPoolCounts(this.tallColumnPool, 0);
    this.syncPoolCounts(this.solidPyramidPool, 0);
    this.syncPoolCounts(this.solidTorusPool, 0);
    this.syncPoolCounts(this.solidOctaPool, 0);
    this.clearGameplayWorldPools();
    if (this.bootStage >= 1) {
      (Object.keys(this.enemyPools) as StandardEnemyKind[]).forEach((kind) => {
        this.syncPoolCounts(this.enemyPools[kind], 0);
      });
    }
    this.presentFrame(0, 0, 0);
  }

  /**
   * Renders the continuous Tesseract Opening Cinematic on the main WebGL canvas,
   * ending cleanly locked to exact isometric gameplay framing at t = 27.6..29.4s.
   */
  renderIntroCinematic(
    elapsedSec: number,
    dt: number,
    biome: ClayBiome,
    colorId: TesseractColorId = 'obsidian',
    materialId: TesseractMaterialId = 'matte_clay',
    energyColorId: EnergyColorId = 'prism_classic',
    arenaId: SpawnArenaId = 'base',
    arenaSeed = 1337,
    enchantEnabled = false,
    enchantColorId: EnchantmentColorId = 'arcane_violet'
  ): void {
    if (this.isContextUnavailable()) return;
    this.ensureGameplayPoolsReady();
    const t = Math.max(0, Math.min(29.4, elapsedSec));
    this.clearOverlayIfNeeded();

    this.currentBiomeId = '';
    this.lastTitleTimeSec = t;
    this.applyEnergyColor(energyColorId, colorId, enchantColorId, enchantEnabled);
    this.fractureTimeUniform.value = t;
    this.beamShaderMat.uniforms.uTime.value = t;
    this.ringShaderMat.uniforms.uTime.value = t;
    this.sphereWaveShaderMat.uniforms.uTime.value = t;
    this.arcShaderMat.uniforms.uTime.value = t;
    this.whipSlashMat.uniforms.uTime.value = t;
    this.flareShaderMat.uniforms.uTime.value = t;
    weaponChromaticUniforms.uTime.value = t;

    this.constellationStarPool.count = 0;
    this.syncPoolCounts(this.lockedSpherePool, 0);
    this.syncPoolCounts(this.weaponPlinthPool, 0);
    this.syncPoolCounts(this.weaponCrystalPool, 0);
    if (this.meritShrineGroup) this.meritShrineGroup.visible = false;
    if (this.sanctuaryDropPool) this.syncInstancedMesh(this.sanctuaryDropPool, 0);
    if (this.shrineShatterDebrisPool) this.syncPoolCounts(this.shrineShatterDebrisPool, 0);
    if (this.shrineShatterEnergyPool) this.syncInstancedMesh(this.shrineShatterEnergyPool, 0);
    this.clearGameplayWorldPools();
    const enemyCounts: Record<StandardEnemyKind, number> = {
      tetra_dart: 0,
      octa_drone: 0,
      cube_heavy: 0,
      prism_turret: 0,
      orb_caster: 0,
      spike_star: 0,
      dodeca_guard: 0,
      obelisk_colossus: 0,
      torus_weaver: 0,
      chrono_sentinel: 0,
      cube_scout: 0,
      cube_artillery: 0,
      cube_fort: 0,
      tetra_archer: 0,
      tetra_laser: 0,
      torus_disc: 0,
      torus_sentinel: 0,
      torus_healer: 0,
      octa_prism: 0,
      octa_summoner: 0,
      octa_shielder: 0,
      pylon_spark: 0,
      pylon_warden: 0,
      pylon_tesla: 0,
      pylon_amplifier: 0,
      chrono_warden: 0,
      chrono_sniper: 0,
      chrono_lancer: 0,
      chrono_phantom: 0,
      chrono_dialist: 0,
      chrono_echo: 0,
    };
    const shardCounts: Record<ShardShape, number> = { cube: 0, wedge: 0, slab: 0, prism: 0 };

    // -------------------------------------------------------------------------
    // 1. Background, Persistent Fog, Lighting, Floor Visibility & Camera Framing
    // -------------------------------------------------------------------------
    const voidReveal = smoothstep(0.0, 1.1, t);
    const freezeWindow = t >= 6.0 && t < 6.52;
    const joltWindow = t >= 6.32 && t < 6.66;
    const crimsonIn = smoothstep(9.35, 11.4, t) * (1 - smoothstep(18.0, 18.6, t));

    // Desperate outnumbered last-stand impact flashes right up to 18s core detonation
    let lastStandFlash = 0;
    if (t >= 15.0 && t < 18.0) {
      for (let i = 0; i < INTRO_SLASH_EVENTS.length; i++) {
        const ev = INTRO_SLASH_EVENTS[i];
        if (!ev.hasImpactFlash) continue;
        if (t >= ev.startSec && t <= ev.startSec + ev.duration) {
          const p = (t - ev.startSec) / ev.duration;
          const pulse = Math.sin(p * Math.PI);
          lastStandFlash = Math.max(lastStandFlash, pulse * (ev.startSec >= 17.0 ? 0.92 : 0.65));
        }
      }
    }

    // ~4.45-second white explosion flash (18.0 -> 22.45s): holds pure white peak then fades smoothly onto the broken Tesseract
    const explosionWhiteFlash =
      smoothstep(18.02, 18.28, t) * (1 - smoothstep(19.65, 22.45, t));
    const whiteFlash = clamp01(lastStandFlash * 0.46 + explosionWhiteFlash);
    // Reveal arena world right behind the peak of the pure white flash
    const worldReveal = smoothstep(19.05, 20.4, t);

    // Zero-GC color interpolation: void -> crimson menace -> white detonation -> gameplay biome
    _introBgCol.setRGB(
      lerp(0.0, 0.02, voidReveal),
      lerp(0.0, 0.02, voidReveal),
      lerp(0.0, 0.032, voidReveal)
    );
    if (crimsonIn > 0.001) {
      _introBgCol.lerp(_introCrimsonCol, crimsonIn * 0.94);
    }
    if (worldReveal > 0.001) {
      _introTargetCol.setHex(arenaId === 'abyss' ? 0x131722 : biome.fogHex);
      _introBgCol.lerp(_introTargetCol, worldReveal);
    }
    if (whiteFlash > 0.001) {
      _introBgCol.lerp(_introWhiteCol, whiteFlash);
    }

    const bgHex = _introBgCol.getHex();
    if (worldReveal > 0.05) {
      this.setSceneFogAndBg(bgHex, lerp(95, 78, worldReveal), lerp(200, 172, worldReveal));
    } else {
      this.setSceneFogAndBg(bgHex, 9000, 10000);
    }

    // Reveal the real arena floor directly behind the pure white flash (t >= 19.1s)
    if (t >= 19.1) {
      this.floorMesh.visible = true;
      this.floorMesh.position.set(0, 0, 0);
      this.floorTex.offset.set(0, 0);
      this.floorHoleUniforms.uHolesEnabled.value = arenaId === 'colossal_island' ? 1 : 0;
      this.floorHoleUniforms.uHoleTime.value = t;
      this.updateArchitecturalPlinths(0, 0, arenaId, arenaSeed);
    } else {
      this.floorMesh.visible = false;
      this.syncPoolCounts(this.pillarPool, 0);
      this.syncPoolCounts(this.spirePool, 0);
      this.syncPoolCounts(this.anchorPool, 0);
      this.syncPoolCounts(this.tetraPropPool, 0);
      this.syncPoolCounts(this.torusPropPool, 0);
      this.syncPoolCounts(this.hourglassPropPool, 0);
      this.syncPoolCounts(this.tallColumnPool, 0);
      this.syncPoolCounts(this.solidPyramidPool, 0);
      this.syncPoolCounts(this.solidTorusPool, 0);
      this.syncPoolCounts(this.solidOctaPool, 0);
    }

    this.fogOverlayMesh.visible = t >= 19.2;
    this.fogBlend = worldReveal * 0.25;
    this.applyFogBlend(this.fogBlend);

    // Lighting: subtle rim void -> gently lifted crimson combat lighting -> full studio rig behind white flash
    const lightWake = smoothstep(19.05, 20.4, t);
    this.hemiLight.color.setHex(0xffffff);
    if (t < 19.1) {
      _color.setHex(0x1a1a26).lerp(_introCrimsonCol, crimsonIn * 0.85);
      this.hemiLight.groundColor.copy(_color);
    } else {
      this.hemiLight.groundColor.setHex(0x5c5e66);
    }
    this.hemiLight.intensity =
      lerp(0.58 + voidReveal * 0.42 + crimsonIn * 0.28, 0.86, lightWake) + whiteFlash * 1.25;
    this.keyLight.intensity = lerp(0.88 + crimsonIn * 0.45, 1.56, lightWake) + whiteFlash * 0.9;
    this.keyLight.position.set(22, 38, 16);
    this.keyLight.target.position.set(0, 0, 0);
    this.abyssLight.position.set(0, 6.8, 0);
    this.abyssLight.intensity = arenaId === 'abyss' && t >= 19.15 ? 28 * lightWake : 0;

    // Camera choreography:
    // 00–19.1s: centered void framing (zooming subtly during combat)
    // 19.1–22.4s: 4.45s white flash fade-out + smooth zoom directly onto the broken Tesseract
    // 22.4–26.2s: 4s heartbeat & reanimation close-up
    // 26.2–27.55s: smooth pull-back during omnidirectional lightning storm to exact gameplay isometric view
    const targetGameplayHalfH = this.computeGameplayHalfH();
    let halfH = 14.5;
    let camPosX = 34;
    let camPosY = 30;
    let camPosZ = 34;
    const lookX = 0;
    let lookY = 1.05;
    const lookZ = 0;

    if (t < 19.1) {
      const combatZoom = smoothstep(9.8, 17.5, t);
      halfH = 14.2 - combatZoom * 2.8;
      const panAngle = Math.sin(t * 0.24) * 0.08;
      const rCam = 48;
      camPosX = Math.cos(Math.PI * 0.25 + panAngle) * rCam;
      camPosY = 30;
      camPosZ = Math.sin(Math.PI * 0.25 + panAngle) * rCam;
      lookY = 1.15;
    } else if (t < 22.4) {
      const zoomIn = smoothstep(19.1, 22.4, t);
      halfH = lerp(8.4, 4.7, zoomIn);
      camPosX = lerp(19.5, 12.2, zoomIn);
      camPosY = lerp(9.2, 5.1, zoomIn);
      camPosZ = lerp(21.5, 13.8, zoomIn);
      lookY = lerp(0.95, 0.72, zoomIn);
    } else if (t < 26.2) {
      const liftBack = smoothstep(23.0, 26.2, t);
      halfH = lerp(4.7, 6.4, liftBack);
      camPosX = lerp(12.2, 14.8, liftBack);
      camPosY = lerp(5.1, 7.6, liftBack);
      camPosZ = lerp(13.8, 16.5, liftBack);
      lookY = lerp(0.72, 0.92, liftBack);
    } else {
      const glide = smoothstep(26.2, 27.55, t);
      halfH = lerp(6.4, targetGameplayHalfH, glide);
      camPosX = lerp(14.8, 42, glide);
      camPosY = lerp(7.6, 38, glide);
      camPosZ = lerp(16.5, 42, glide);
      lookY = lerp(0.92, 0.0, glide);
    }

    // Screen shakes (6.32s jolt, 8.45s 3D fracture, last-stand hits, 18s core blast, 26.2s lightning storm)
    let shakeAmp = 0;
    if (joltWindow) {
      shakeAmp = Math.sin(((t - 6.32) / 0.34) * Math.PI) * 0.85;
    } else if (t >= 8.45 && t < 9.1) {
      shakeAmp = (1 - (t - 8.45) / 0.65) * 0.65;
    } else if (t >= 18.0 && t < 18.75) {
      shakeAmp = (1 - (t - 18.0) / 0.75) * 1.35;
    } else if (t >= 26.2 && t < 26.88) {
      shakeAmp = (1 - (t - 26.2) / 0.68) * 1.05;
    } else if (lastStandFlash > 0.15) {
      shakeAmp = lastStandFlash * 0.34;
    }
    const shakeX = shakeAmp > 0 ? Math.sin(t * 73) * shakeAmp : 0;
    const shakeZ = shakeAmp > 0 ? Math.cos(t * 61) * shakeAmp : 0;

    this.updateFrustum(halfH);
    this.camera.up.set(0, 1, 0);
    this.camera.position.set(camPosX + shakeX, camPosY, camPosZ + shakeZ);
    this.camera.lookAt(lookX, lookY, lookZ);
    this.camera.updateMatrixWorld();
    this.camX = 0;
    this.camZ = 0;
    this.syncCameraProjectionBasis(lookX, lookY, lookZ);

    // Extract viewport orthonormal camera basis for aspect-aware edge entry
    const cw = Math.max(1, this.container.clientWidth);
    const ch = Math.max(1, this.container.clientHeight);
    const aspect = cw / ch;
    const halfW = halfH * aspect;
    _introCamRight.setFromMatrixColumn(this.camera.matrixWorld, 0).normalize();
    _introCamUp.setFromMatrixColumn(this.camera.matrixWorld, 1).normalize();
    _introCamFwd.setFromMatrixColumn(this.camera.matrixWorld, 2).normalize();
    _introLookVec.set(lookX, lookY, lookZ);

    for (let f = 0; f < INTRO_AMBIENT_4D_FORMS.length; f++) {
      const form = INTRO_AMBIENT_4D_FORMS[f];
      const frozenTime = Math.min(t, 6.0);
      const travel = clamp01((frozenTime - form.appearSec) / form.travelDurationSec);
      const padU = form.edgePadding / Math.max(4, halfW);
      const padV = form.edgePadding / Math.max(4, halfH);
      const startU =
        form.startEdge[0] <= -0.99
          ? -1 - padU
          : form.startEdge[0] >= 0.99
            ? 1 + padU
            : form.startEdge[0];
      const startV =
        form.startEdge[1] <= -0.99
          ? -1 - padV
          : form.startEdge[1] >= 0.99
            ? 1 + padV
            : form.startEdge[1];
      const endU =
        form.endEdge[0] <= -0.99
          ? -1 - padU
          : form.endEdge[0] >= 0.99
            ? 1 + padU
            : form.endEdge[0];
      const endV =
        form.endEdge[1] <= -0.99
          ? -1 - padV
          : form.endEdge[1] >= 0.99
            ? 1 + padV
            : form.endEdge[1];

      const u = lerp(startU, endU, travel) * halfW;
      const v = lerp(startV, endV, travel) * halfH;
      _introFormOrigins[f]
        .copy(_introLookVec)
        .addScaledVector(_introCamRight, u)
        .addScaledVector(_introCamUp, v)
        .addScaledVector(_introCamFwd, form.depthOffset);
    }

    // -------------------------------------------------------------------------
    // 2. Player Tesseract Animation (00-28s)
    // -------------------------------------------------------------------------
    this.tesseractGroup.visible = true;
    let px = 0;
    let pz = 0;
    let pyOffset = 0;
    let tiltX = 0;
    let tiltZ = 0;
    let scaleMult = 1.0;
    let edgeGlowMult = 1.0;
    let rotAdvance = dt;

    if (t < 1.0) {
      edgeGlowMult = lerp(0.45, 1.34, t);
      rotAdvance = dt * 0.55;
    } else if (t < 6.0) {
      edgeGlowMult = 1.3 + 0.08 * Math.sin(t * 2.2);
      rotAdvance = dt * 0.62;
    } else if (freezeWindow) {
      rotAdvance = 0;
      edgeGlowMult = 0.95;
    } else if (t < 7.55) {
      rotAdvance = dt * 0.9;
      if (t >= 6.6 && t <= 7.25) {
        px = Math.sin(t * 95) * 0.08;
        pz = Math.cos(t * 82) * 0.08;
      }
    } else if (t < 8.45) {
      // Tilts toward disintegrating shape, hesitates, then panics!
      const pT = t - 7.55;
      if (pT < 0.32) {
        tiltZ = 0.24 * (pT / 0.32);
        rotAdvance = dt * 0.25;
      } else if (pT < 0.5) {
        tiltZ = 0.24;
        rotAdvance = 0.0; // brief hesitation
      } else {
        tiltZ = 0.24 * (1 - (pT - 0.5) / 0.4);
        rotAdvance = dt * lerp(0.8, 3.6, (pT - 0.5) / 0.4);
      }
    } else if (t < 10.4) {
      rotAdvance = dt * 2.85;
    } else if (t < 17.95) {
      // Fights desperately while outnumbered & buried, with dodge offsets + flash bursts right until 18s detonation
      const crowdPress = smoothstep(15.2, 17.45, t);
      rotAdvance = dt * (3.2 + (t - 10.4) * 1.65);
      for (let i = 0; i < INTRO_SLASH_EVENTS.length; i++) {
        const ev = INTRO_SLASH_EVENTS[i];
        const dtEv = t - ev.startSec;
        if (dtEv >= -0.14 && dtEv <= 0.42) {
          const env = Math.sin(clamp01((dtEv + 0.14) / 0.56) * Math.PI);
          px += ev.dodgeX * env;
          pz += ev.dodgeZ * env;
        }
      }
      if (t >= 17.45) {
        const contract = smoothstep(17.45, 17.95, t);
        scaleMult = lerp(1.0, 0.72, contract);
      }
      edgeGlowMult = lerp(1.05, 0.62, crowdPress * 0.6) + lastStandFlash * 1.45;
    } else if (t < 19.1) {
      // Explosion rebound right into the 4.45-second blinding white flash
      const rebound = clamp01((t - 17.95) / 0.45);
      scaleMult = lerp(1.28, 1.0, rebound);
      rotAdvance = dt * lerp(14.0, 1.5, rebound);
      edgeGlowMult = 2.0;
    } else if (t < 22.2) {
      // 19.1–22.2s: Zoomed reveal under fading white flash onto the visibly BROKEN Tesseract on the slab
      pyOffset = -0.68;
      tiltX = 0.48;
      tiltZ = -0.32;
      rotAdvance = dt * lerp(0.24, 0.04, smoothstep(19.1, 20.4, t));
      edgeGlowMult = lerp(1.1, 0.18, smoothstep(19.1, 20.8, t));
    } else if (t < 26.2) {
      // 22.2–26.2s: 4-second living heartbeat ("lub-dub") & seized mechanical reanimation
      const reanimProg = smoothstep(22.2, 26.2, t);
      const liftProg = smoothstep(23.05, 25.85, t);
      const lubDub = (c: number) =>
        Math.exp(-Math.pow((t - c) / 0.09, 2)) +
        0.72 * Math.exp(-Math.pow((t - (c + 0.22)) / 0.11, 2));
      const hb = Math.min(1.25, lubDub(22.3) + lubDub(23.4) + lubDub(24.5));
      const jerkWave =
        Math.exp(-Math.pow((t - 23.45) * 11, 2)) +
        Math.exp(-Math.pow((t - 24.0) * 11, 2)) +
        Math.exp(-Math.pow((t - 24.6) * 11, 2));

      scaleMult = 1.0 + hb * 0.11;
      pyOffset = lerp(-0.68, 0.0, liftProg) + hb * 0.04;
      tiltX = lerp(0.48, 0.0, liftProg);
      tiltZ = lerp(-0.32, 0.0, liftProg) + hb * 0.05;
      rotAdvance = dt * (lerp(0.16, 3.2, reanimProg * reanimProg) + hb * 1.45 + jerkWave * 2.6);
      edgeGlowMult = lerp(0.22, 1.85, reanimProg) + hb * 1.1;
    } else if (t < 27.45) {
      // 26.2s Awakening: full lightning rain storm in all directions & crisp lock into hover
      const burstEnv = Math.sin(clamp01((t - 26.2) / 0.36) * Math.PI);
      scaleMult = 1.0 + burstEnv * 0.16;
      rotAdvance = dt * lerp(4.4, 1.0, smoothstep(26.2, 27.35, t));
      edgeGlowMult = lerp(1.95, 1.0, smoothstep(26.2, 27.2, t));
    } else {
      // Locked in exact gameplay pose
      rotAdvance = dt * 1.0;
      edgeGlowMult = 1.0;
    }

    // Apply Tesseract pose & 4D projection
    this.tesseractPhase += rotAdvance;
    const tRot = this.tesseractPhase;
    this.tesseractGroup.position.set(px, pyOffset, pz);
    this.tesseractGroup.rotation.set(tiltX, 0, tiltZ);
    this.tesseractGroup.scale.setScalar(scaleMult);
    this.tesseractShadowMesh.visible = t >= 19.1;
    this.tesseractShadowMesh.rotation.y = tRot * 0.4;

    const introNeonOpening = 1 - smoothstep(5.8, 8.6, t);
    const baseTessCol = getTesseractColorDef(colorId);
    const matDef = getTesseractMaterialDef(materialId);
    const eCol = getEnergyColorDef(energyColorId);
    this.tesseractEdgeMat.color
      .setHex(t >= 17.95 && t < 19.15 ? 0xffffff : baseTessCol.hex)
      .lerp(_introRiftCyan, introNeonOpening * 0.38)
      .lerp(_color.setHex(0xffffff), clamp01((edgeGlowMult - 0.95) * 0.45));
    if (edgeGlowMult < 0.75) {
      this.tesseractEdgeMat.color.multiplyScalar(Math.max(0.22, edgeGlowMult));
    }
    this.tesseractEdgeMat.metalness = matDef.metalness;
    this.tesseractEdgeMat.roughness = matDef.roughness;
    this.tesseractEdgeMat.opacity = matDef.opacity;
    this.tesseractEnchantAuraInst.count = 0;
    this.tesseractXrayInst.count = 0;
    this.tesseractXrayJointInst.count = 0;
    this.tesseractXrayHaloMesh.visible = false;
    this.shieldAegisInst.count = 0;
    this.shieldAegisJointInst.count = 0;

    if (edgeGlowMult < 0.25) {
      this.tesseractInnerMat.color.setHex(0x18181b);
    } else if (t >= 17.1 && t < 19.8) {
      this.tesseractInnerMat.color.setHex(0xffffff);
    } else {
      this.tesseractInnerMat.color
        .setHex(energyColorId === 'prism_classic' ? 0xffffff : eCol.hex)
        .lerp(_introRiftCyan, introNeonOpening * 0.42)
        .multiplyScalar(Math.min(1.55, edgeGlowMult));
    }

    const aXW = tRot * 0.89;
    const aZW = tRot * 0.62;
    const aXY = tRot * 0.32;
    const cXW = Math.cos(aXW);
    const sXW = Math.sin(aXW);
    const cZW = Math.cos(aZW);
    const sZW = Math.sin(aZW);
    const cXY = Math.cos(aXY);
    const sXY = Math.sin(aXY);
    const d4 = 2.75;
    const baseScale = 0.62;
    const centerY = 1.58;

    for (let i = 0; i < 16; i++) {
      const v = TESSERACT_VERTS_4D[i];
      let x = v[0];
      let y = v[1];
      let z = v[2];
      let w = v[3];
      const x1 = x * cXW - w * sXW;
      const w1 = x * sXW + w * cXW;
      x = x1;
      w = w1;
      const z1 = z * cZW - w * sZW;
      const w2 = z * sZW + w * cZW;
      z = z1;
      w = w2;
      const x2 = x * cXY - y * sXY;
      const y2 = x * sXY + y * cXY;
      x = x2;
      y = y2;
      const persp = (d4 / (d4 - w * 0.85)) * baseScale;
      this.projected4D[i].set(x * persp, centerY + y * persp * 0.92, z * persp);
    }

    const edgeThickness = 0.102;
    const isBrokenPhase = t >= 19.1 && t < 25.6;
    const restoreIntegrity = t < 22.3 ? 0 : smoothstep(22.3, 25.6, t);
    for (let e = 0; e < 32; e++) {
      const [ia, ib] = TESSERACT_EDGES[e];
      const va = this.projected4D[ia];
      const vb = this.projected4D[ib];
      _pos.addVectors(va, vb).multiplyScalar(0.5);
      _dir.subVectors(vb, va);
      const len = _dir.length() || 0.01;
      _dir.divideScalar(len);

      let edgeW = edgeThickness;
      let edgeL = len + edgeThickness * 0.45;
      let innerL = len + edgeThickness * 0.08;

      // Broken Tesseract state (18.45–24.4s): missing edges & crooked snapped stumps gradually re-knitted during 4s heartbeat
      if (isBrokenPhase && e % 4 === 1) {
        const slot = Math.floor(e / 4); // 0..7
        const restoreThreshold = slot / 8;
        if (restoreIntegrity < restoreThreshold) {
          if (slot % 3 === 0) {
            // Snapped crooked stump hanging off vertex
            const stumpProg = clamp01(restoreIntegrity / Math.max(0.1, restoreThreshold));
            _pos.lerpVectors(va, vb, 0.25 + stumpProg * 0.25);
            _pos.y -= 0.09 * (1 - stumpProg);
            _euler.set(0.24 * (1 - stumpProg), 0, -0.32 * (1 - stumpProg));
            _dir.applyEuler(_euler).normalize();
            edgeL = len * (0.42 + stumpProg * 0.58);
            innerL = edgeL * 0.82;
          } else {
            // Completely shattered/missing edge until reanimation reconnects it
            edgeW = 0.0001;
            edgeL = 0.0001;
            innerL = 0.0001;
          }
        }
      }
      _quat.setFromUnitVectors(_up, _dir);

      _scale.set(edgeW, edgeL, edgeW);
      _mat4.compose(_pos, _quat, _scale);
      this.tesseractEdgeInst.setMatrixAt(e, _mat4);

      _scale.set(edgeW * 0.34, innerL, edgeW * 0.34);
      _mat4.compose(_pos, _quat, _scale);
      this.tesseractInnerEdgeInst.setMatrixAt(e, _mat4);
    }
    this.tesseractEdgeInst.count = 32;
    this.tesseractEdgeInst.instanceMatrix.needsUpdate = true;
    this.tesseractInnerEdgeInst.count = 32;
    this.tesseractInnerEdgeInst.instanceMatrix.needsUpdate = true;

    _quat.identity();
    for (let i = 0; i < 16; i++) {
      const jointMissing = isBrokenPhase && (i === 3 || i === 7 || i === 11) && restoreIntegrity < 0.55;
      _scale.setScalar(jointMissing ? 0.0001 : edgeThickness * 1.18);
      _mat4.compose(this.projected4D[i], _quat, _scale);
      this.tesseractJointInst.setMatrixAt(i, _mat4);
    }
    this.tesseractJointInst.count = 16;
    this.tesseractJointInst.instanceMatrix.needsUpdate = true;

    // -------------------------------------------------------------------------
    // 3. Ambient 4D Hyper-Shapes (1.65–8.85s: real border entry -> 6.0s freeze -> glitch -> dissolve)
    //    + 3D Spatial Reality Rupture Rays (8.45–9.75s, replaces 2D glass overlay)
    // -------------------------------------------------------------------------
    let hyperEdgeIdx = 0;
    if (t >= 1.65 && t < 8.85) {
      const frozenTime = Math.min(t, 6.0);
      const glitchPhase = clamp01((t - 6.6) / 1.8);
      const dissolvePhase = smoothstep(7.35, 8.65, t);

      for (let f = 0; f < INTRO_AMBIENT_4D_FORMS.length; f++) {
        const form = INTRO_AMBIENT_4D_FORMS[f];
        if (t < form.appearSec) continue;

        const origin = _introFormOrigins[f];
        const fx = origin.x;
        const fy = origin.y;
        const fz = origin.z;

        const rT = frozenTime * form.rotSpeed + f * 1.3;
        const ca = Math.cos(rT);
        const sa = Math.sin(rT);
        const cb = Math.cos(rT * 0.71);
        const sb = Math.sin(rT * 0.71);

        const verts = form.kind === 'orthoplex' ? ORTHOPLEX_VERTS_4D : TESSERACT_VERTS_4D;
        const edges = form.kind === 'orthoplex' ? ORTHOPLEX_EDGES : TESSERACT_EDGES;
        const vCount = verts.length;

        for (let vi = 0; vi < vCount; vi++) {
          const vv = verts[vi];
          const x1 = vv[0] * ca - vv[3] * sa;
          const w1 = vv[0] * sa + vv[3] * ca;
          const z1 = vv[2] * cb - w1 * sb;
          const w2 = vv[2] * sb + w1 * cb;
          const p4 = (2.6 / (2.6 - w2 * 0.75)) * form.scale * 1.15;
          this.introVerts4DBuf[vi].set(fx + x1 * p4, fy + vv[1] * p4, fz + z1 * p4);
        }

        _color.setHex(form.tintHex);
        _color.lerp(_introRiftCyan, 0.35 * (1 - crimsonIn));
        if (crimsonIn > 0) _color.lerp(_introRiftCrimson, crimsonIn);

        for (let ei = 0; ei < edges.length && hyperEdgeIdx < 190; ei++) {
          const hash = ((ei * 37 + f * 13) % 11) / 11;
          if (glitchPhase > 0.1 && hash < dissolvePhase * 0.88) continue;

          const [ia, ib] = edges[ei];
          const va = this.introVerts4DBuf[ia];
          const vb = this.introVerts4DBuf[ib];
          _pos.addVectors(va, vb).multiplyScalar(0.5);
          _dir.subVectors(vb, va);
          const len = _dir.length() || 0.01;
          _dir.divideScalar(len);
          _quat.setFromUnitVectors(_up, _dir);

          const thick = 0.068 * form.scale * (1 - dissolvePhase * 0.45);
          _scale.set(thick, len, thick);
          _mat4.compose(_pos, _quat, _scale);
          this.introHyperEdgeInst.setMatrixAt(hyperEdgeIdx, _mat4);
          this.introHyperEdgeInst.setColorAt(hyperEdgeIdx, _color);
          hyperEdgeIdx++;

          // Edge ghost doubling during 6.6–8.4s
          if (glitchPhase > 0.05 && ei % 3 === 0 && hyperEdgeIdx < 190) {
            const jx = Math.sin(t * 48 + ei) * 0.24 * glitchPhase;
            const jy = Math.cos(t * 39 + ei) * 0.2 * glitchPhase;
            _pos.x += jx;
            _pos.y += jy;
            _scale.set(thick * 0.65, len * 0.92, thick * 0.65);
            _mat4.compose(_pos, _quat, _scale);
            this.introHyperEdgeInst.setMatrixAt(hyperEdgeIdx, _mat4);
            this.introHyperEdgeInst.setColorAt(hyperEdgeIdx, _introWhiteCol);
            hyperEdgeIdx++;
          }
        }
      }
    }

    // 3D Spatial Reality Rupture (08.45–09.75s): sharp 3D fracture rays bursting from the collapsing forms & center
    if (t >= 8.45 && t < 9.75) {
      const rAge = t - 8.45;
      for (let i = 0; i < INTRO_SPATIAL_RIFTS.length && hyperEdgeIdx < 254; i++) {
        const r = INTRO_SPATIAL_RIFTS[i];
        const localT = rAge - r.delay;
        if (localT <= 0) continue;
        const burst = smoothstep(0.0, 0.22, localT);
        const fade = 1 - smoothstep(0.55, 1.22, localT);
        if (fade <= 0.02) continue;

        const baseOrigin =
          r.sourceFormIdx >= 0 ? _introFormOrigins[r.sourceFormIdx] : _introLookVec;
        const dist = localT * r.speed;
        const beamLen = lerp(r.baseLen, r.maxLen, burst) * fade;
        const thick = r.thickness * (0.4 + 0.85 * fade);

        _dir.set(
          r.dirX + r.spinAxisX * localT * 0.35,
          r.dirY,
          r.dirZ + r.spinAxisZ * localT * 0.35
        ).normalize();
        _pos
          .copy(baseOrigin)
          .addScaledVector(_dir, dist);
        _quat.setFromUnitVectors(_up, _dir);
        _scale.set(thick, beamLen, thick);
        _mat4.compose(_pos, _quat, _scale);
        this.introHyperEdgeInst.setMatrixAt(hyperEdgeIdx, _mat4);

        if (i % 5 === 0) {
          _color.setRGB(1.0, 0.82, 0.28);
        } else if (i % 4 === 0) {
          _color.copy(_introRiftCrimson);
        } else if (i % 3 === 0) {
          _color.copy(_introRiftCyan);
        } else {
          _color.copy(_introWhiteCol);
        }
        this.introHyperEdgeInst.setColorAt(hyperEdgeIdx, _color);
        hyperEdgeIdx++;
      }
    }

    this.introHyperEdgeInst.count = hyperEdgeIdx;
    this.introHyperEdgeInst.instanceMatrix.needsUpdate = true;
    if (this.introHyperEdgeInst.instanceColor) {
      this.introHyperEdgeInst.instanceColor.needsUpdate = true;
    }

    // -------------------------------------------------------------------------
    // 4. Lightning Bolt (6.60–7.25s), Combat Slashes (10.5–17.95s) & Awakening Lightning Storm (25.0–26.38s)
    // -------------------------------------------------------------------------
    let arcIdx = 0;
    if (t >= 6.6 && t <= 7.26) {
      const boltFade = 1 - smoothstep(6.95, 7.26, t);
      this.setBeamTransform(this.arcPool, arcIdx, -24, -14, 24, 14, 2.05 * boltFade, 4.4, 0.7);
      _color.setRGB(0.35, 1.0, 1.0);
      this.arcPool.setColorAt(arcIdx++, _color);
      if (arcIdx < MAX_ARCS) {
        this.setBeamTransform(this.arcPool, arcIdx, -18, 16, 20, -14, 1.35 * boltFade, 2.6, 5.2);
        _color.setRGB(1.0, 0.28, 0.48);
        this.arcPool.setColorAt(arcIdx++, _color);
      }
    }

    // 26.2–27.58s: Awakening rain of lightning ("pluie de foudre dans tous les sens à des distances et tailles différentes")
    let whipIdx = 0;
    let flareIdx = 0;
    // Breathing harmonic neon aura around the Tesseract during the opening void (0.15 -> 6.0s)
    if (t >= 0.15 && t < 6.0 && flareIdx < MAX_FLARES) {
      const auraEnv = smoothstep(0.15, 1.35, t) * (1 - smoothstep(5.4, 6.0, t));
      const breath = 1.0 + 0.14 * Math.sin(t * 2.1);
      if (auraEnv > 0.01) {
        _pos.set(0, 1.58, 0);
        _quat.identity();
        _scale.setScalar(1.95 * auraEnv * breath);
        _mat4.compose(_pos, _quat, _scale);
        this.beamFlarePool.setMatrixAt(flareIdx, _mat4);
        _color.setRGB(0.18, 0.82, 1.0);
        this.beamFlarePool.setColorAt(flareIdx++, _color);
      }
    }
    // Reality rupture central implosion flare (8.45 -> 9.25s)
    if (t >= 8.45 && t < 9.25 && flareIdx < MAX_FLARES) {
      const rBurst = smoothstep(8.45, 8.58, t) * (1 - smoothstep(8.72, 9.25, t));
      if (rBurst > 0.01) {
        _pos.set(0, 1.58, 0);
        _quat.identity();
        _scale.setScalar(5.8 * rBurst);
        _mat4.compose(_pos, _quat, _scale);
        this.beamFlarePool.setMatrixAt(flareIdx, _mat4);
        _color.setRGB(1.0, 0.42, 0.62);
        this.beamFlarePool.setColorAt(flareIdx++, _color);
      }
    }
    // Core overload detonation shockflare (17.92 -> 18.85s)
    if (t >= 17.92 && t < 18.85 && flareIdx < MAX_FLARES) {
      const dProg = clamp01((t - 17.92) / 0.93);
      const dFlare = Math.sin(dProg * Math.PI) * (1.2 - dProg * 0.4);
      _pos.set(px, 1.48, pz);
      _quat.identity();
      _scale.setScalar(8.5 * Math.max(0, dFlare));
      _mat4.compose(_pos, _quat, _scale);
      this.beamFlarePool.setMatrixAt(flareIdx, _mat4);
      _color.setRGB(1.0, 0.96, 0.88);
      this.beamFlarePool.setColorAt(flareIdx++, _color);
    }
    // Living lub-dub heartbeat flare beneath the broken Tesseract (22.2 -> 26.15s)
    if (t >= 22.2 && t < 26.15 && flareIdx < MAX_FLARES) {
      const lub = (c: number) =>
        Math.exp(-Math.pow((t - c) / 0.11, 2)) +
        0.72 * Math.exp(-Math.pow((t - (c + 0.22)) / 0.13, 2));
      const hbGlow = Math.min(1.3, lub(22.3) + lub(23.4) + lub(24.5));
      if (hbGlow > 0.04) {
        _pos.set(0, 0.95, 0);
        _quat.identity();
        _scale.setScalar(1.8 + hbGlow * 2.35);
        _mat4.compose(_pos, _quat, _scale);
        this.beamFlarePool.setMatrixAt(flareIdx, _mat4);
        _color.setRGB(1.0, 0.48 + hbGlow * 0.28, 0.26 + hbGlow * 0.22);
        this.beamFlarePool.setColorAt(flareIdx++, _color);
      }
    }
    if (t >= 26.2 && t < 27.58) {
      const lAge = t - 26.2;
      const lFade = 1 - smoothstep(0.78, 1.38, lAge);
      const tickStep = Math.floor(lAge * 18);
      const boltCount = this.isMobileDevice ? 20 : 28;
      for (let i = 0; i < boltCount && arcIdx < MAX_ARCS; i++) {
        const h1 = Math.abs(Math.sin(i * 12.9898 + tickStep * 78.233) * 43758.5453) % 1;
        const h2 = Math.abs(Math.sin(i * 93.989 + tickStep * 41.13) * 24634.6345) % 1;
        const h3 = Math.abs(Math.sin(i * 47.123 + tickStep * 19.37) * 19432.2719) % 1;
        const h4 = Math.abs(Math.sin(i * 67.531 + tickStep * 53.71) * 31947.8123) % 1;
        const ang = (i / boltCount) * Math.PI * 2 + (h1 - 0.5) * 0.65;

        let x1 = 0;
        let z1 = 0;
        let x2 = 0;
        let z2 = 0;
        let yStart = 1.25;
        let yEnd = 1.0;
        let width = 1.0;

        if (i % 3 === 0) {
          // Sky-to-ground lightning rain bolts hitting varied spots across the arena
          const strikeDist = 3.5 + h2 * 26.0;
          x2 = Math.cos(ang) * strikeDist;
          z2 = Math.sin(ang) * strikeDist;
          x1 = x2 + (h3 - 0.5) * 5.2;
          z1 = z2 + (h4 - 0.5) * 5.2;
          yStart = 9.5 + h3 * 7.5;
          yEnd = 0.12 + h4 * 1.25;
          width = (0.55 + h2 * 2.15) * lFade;
        } else if (i % 3 === 1) {
          // Omnidirectional 360° radial & upward diagonal bolts bursting from the Tesseract at varied distances & sizes
          const reach = (4.2 + h2 * 25.0) * (0.68 + 0.32 * lFade);
          const startR = 0.72;
          x1 = Math.cos(ang) * startR;
          z1 = Math.sin(ang) * startR;
          x2 = Math.cos(ang) * reach;
          z2 = Math.sin(ang) * reach;
          yStart = 1.26 + (h3 - 0.5) * 0.5;
          yEnd = 0.28 + h3 * 8.4;
          width = (0.45 + h4 * 2.35) * lFade;
        } else {
          // Mid-air chaotic cross-bolts across varied distances and sizes
          const dist1 = 3.0 + h1 * 18.0;
          const dist2 = dist1 + 3.5 + h2 * 11.0;
          const ang2 = ang + (h3 - 0.5) * 1.15;
          x1 = Math.cos(ang) * dist1;
          z1 = Math.sin(ang) * dist1;
          x2 = Math.cos(ang2) * dist2;
          z2 = Math.sin(ang2) * dist2;
          yStart = 1.2 + h3 * 7.5;
          yEnd = 0.35 + h4 * 6.5;
          width = (0.5 + h2 * 1.9) * lFade;
        }

        this.setBeamTransform(this.arcPool, arcIdx, x1, z1, x2, z2, width, yStart, yEnd);
        _color.setRGB(h1, i % 3 === 0 ? 0.45 : 0.85, 1.0);
        this.arcPool.setColorAt(arcIdx++, _color);
      }
      if (lFade > 0.08 && flareIdx < MAX_FLARES) {
        _pos.set(0, 1.32, 0);
        _quat.identity();
        _scale.setScalar(4.8 * lFade);
        _mat4.compose(_pos, _quat, _scale);
        this.beamFlarePool.setMatrixAt(flareIdx, _mat4);
        _color.setRGB(0.85, 0.98, 1.0);
        this.beamFlarePool.setColorAt(flareIdx++, _color);
      }
    }

    this.arcPool.count = arcIdx;
    this.arcPool.instanceMatrix.needsUpdate = true;
    if (this.arcPool.instanceColor) this.arcPool.instanceColor.needsUpdate = true;

    if (t >= 10.35 && t < 17.95) {
      for (let i = 0; i < INTRO_SLASH_EVENTS.length && whipIdx < MAX_WHIPS; i++) {
        const ev = INTRO_SLASH_EVENTS[i];
        if (t < ev.startSec || t > ev.startSec + ev.duration) continue;
        const prog = (t - ev.startSec) / ev.duration;
        const cosA = Math.cos(ev.angle);
        const sinA = Math.sin(ev.angle);
        const sx = px + ev.dodgeX * 0.4;
        const sz = pz + ev.dodgeZ * 0.4;
        _pos.set(sx + cosA * ev.length * 0.5, 1.12, sz + sinA * ev.length * 0.5);
        _euler.set(0, Math.atan2(cosA, sinA), 0);
        _quat.setFromEuler(_euler);
        _scale.set(4.8, 1, ev.length);
        _mat4.compose(_pos, _quat, _scale);
        this.whipPool.setMatrixAt(whipIdx, _mat4);
        _color.setRGB(prog, i % 2 === 0 ? 1.0 : 0.0, 0.0);
        this.whipPool.setColorAt(whipIdx++, _color);

        if (flareIdx < MAX_FLARES) {
          _pos.set(ev.enemyHitX, 1.18, ev.enemyHitZ);
          _quat.identity();
          _scale.setScalar((ev.hasImpactFlash ? 3.8 : 2.4) * Math.sin(prog * Math.PI));
          _mat4.compose(_pos, _quat, _scale);
          this.beamFlarePool.setMatrixAt(flareIdx, _mat4);
          _color.setRGB(1.0, 0.96, 1.0);
          this.beamFlarePool.setColorAt(flareIdx++, _color);
        }
      }
    }
    this.whipPool.count = whipIdx;
    this.whipPool.instanceMatrix.needsUpdate = true;
    if (this.whipPool.instanceColor) this.whipPool.instanceColor.needsUpdate = true;
    this.beamFlarePool.count = flareIdx;
    this.beamFlarePool.instanceMatrix.needsUpdate = true;
    if (this.beamFlarePool.instanceColor) this.beamFlarePool.instanceColor.needsUpdate = true;

    // -------------------------------------------------------------------------
    // 5. Shards: 3D Geometric Fracture Burst (08.45–11.6s), Severed Enemy Halves (10.5–16s), Fallen Debris (20–25s)
    // -------------------------------------------------------------------------
    const addShard = (
      shape: ShardShape,
      sx: number,
      sy: number,
      sz: number,
      rx: number,
      ry: number,
      rz: number,
      wx: number,
      wy: number,
      wz: number,
      col: THREE.Color
    ) => {
      const idx = shardCounts[shape];
      if (idx >= MAX_SHARDS_PER_SHAPE) return;
      const pool = this.shardPools[shape];
      _pos.set(sx, sy, sz);
      _euler.set(rx, ry, rz);
      _quat.setFromEuler(_euler);
      _scale.set(wx, wy, wz);
      _mat4.compose(_pos, _quat, _scale);
      pool.main.setMatrixAt(idx, _mat4);
      pool.outline.setMatrixAt(idx, _mat4);
      pool.main.setColorAt(idx, col);
      shardCounts[shape] = idx + 1;
    };

    // 08.45–11.65s: 3D triangles (wedge), rhombi/diamonds (prism), and cubes erupting from the 3 collapsing 4D shapes
    if (t >= 8.45 && t < 11.65) {
      const sAge = t - 8.45;
      const sFade = 1 - smoothstep(2.1, 3.15, sAge);
      if (sFade > 0.02) {
        const shapes: ShardShape[] = ['wedge', 'prism', 'cube'];
        for (let i = 0; i < 36; i++) {
          const origin = _introFormOrigins[i % 3];
          const ang = (i / 36) * Math.PI * 2 + Math.sin(i * 3.1) * 0.45;
          const speed = 3.8 + (i % 7) * 1.35;
          const d = sAge * speed;
          const yLift = Math.sin(i * 2.3) * 2.6 + sAge * ((i % 3) - 1) * 1.45;
          const sz = (0.34 + (i % 4) * 0.14) * sFade;
          const sh = shapes[i % 3];
          _color.setHex(i % 5 === 0 ? 0xe11d48 : i % 2 === 0 ? 0xe2e8f0 : 0x94a3b8);
          addShard(
            sh,
            origin.x + Math.cos(ang) * d,
            origin.y + yLift,
            origin.z + Math.sin(ang) * d,
            t * (1.8 + (i % 3)),
            t * 2.1 + i,
            i,
            sz,
            sz,
            sz,
            _color
          );
        }
      }
    }

    // 10.5–18.0s: Cleanly sliced halves flying apart on both sides of the blade cut
    if (t >= 10.5 && t < 18.05) {
      for (let i = 0; i < INTRO_SLASH_EVENTS.length; i++) {
        const ev = INTRO_SLASH_EVENTS[i];
        const age = t - ev.startSec;
        if (age <= 0 || age > 1.8) continue;
        const fade = 1 - smoothstep(1.1, 1.8, age);
        const perpX = -Math.sin(ev.angle);
        const perpZ = Math.cos(ev.angle);
        const fwdX = Math.cos(ev.angle);
        const fwdZ = Math.sin(ev.angle);
        const halfShape: ShardShape =
          ev.kind === 'cube_heavy' ? 'cube' : ev.kind === 'octa_drone' ? 'prism' : 'wedge';
        for (const side of [-1, 1]) {
          const hx = ev.enemyHitX + (perpX * side * 3.2 + fwdX * 1.8) * age;
          const hz = ev.enemyHitZ + (perpZ * side * 3.2 + fwdZ * 1.8) * age;
          const hy = Math.max(0.3, 1.2 + side * 0.35 * age - 0.8 * age * age);
          const sc = 0.72 * fade;
          _color.copy(SHARD_DARK).lerp(TOON_SLATE, 0.55);
          addShard(
            halfShape,
            hx,
            hy,
            hz,
            age * 5.2 * side,
            age * 3.8,
            side * 0.9,
            sc,
            sc * 0.55,
            sc * 1.1,
            _color
          );
        }
      }
    }

    // 19.1–26.3s: Broken edge shards resting on the floor around the shattered/reanimating Tesseract
    if (t >= 19.1 && t < 26.3) {
      const debrisFade = 1 - smoothstep(25.1, 26.3, t);
      for (let i = 0; i < 11; i++) {
        const ang = (i / 11) * Math.PI * 2 + 0.35;
        const rad = 1.45 + (i % 3) * 0.7;
        const sz = (0.3 + (i % 2) * 0.13) * debrisFade;
        addShard(
          i % 2 === 0 ? 'slab' : 'wedge',
          Math.cos(ang) * rad,
          0.14,
          Math.sin(ang) * rad,
          0.1,
          ang,
          0.25,
          sz * 1.4,
          sz * 0.45,
          sz * 0.55,
          SHARD_DARK
        );
      }
    }

    // -------------------------------------------------------------------------
    // 6. Enemy Swarm, Burial Pile & Explosion Disintegration (09.8–20s)
    // -------------------------------------------------------------------------
    const addEnemy = (
      kind: StandardEnemyKind,
      ex: number,
      ey: number,
      ez: number,
      scale: number,
      rotY: number,
      col: THREE.Color,
      fracture = 0,
      glitch = 0
    ) => {
      const idx = enemyCounts[kind];
      if (idx >= MAX_ENEMY_PER_TYPE) return;
      const pool = this.enemyPools[kind];
      _pos.set(ex, ey, ez);
      _euler.set(0.15, rotY, 0);
      _quat.setFromEuler(_euler);
      _scale.setScalar(Math.max(0.01, scale));
      _mat4.compose(_pos, _quat, _scale);
      pool.main.setMatrixAt(idx, _mat4);
      pool.outline.setMatrixAt(idx, _mat4);
      pool.main.setColorAt(idx, col);
      this.enemyFractureAttrs[kind].setX(idx, fracture);
      this.enemyGlitchAttrs[kind].setX(idx, glitch);
      enemyCounts[kind] = idx + 1;
    };

    // Choreographed attackers before being sliced (including desperate outnumbered waves up to 17.85s)
    if (t >= 9.75 && t < 17.85) {
      _color.copy(TOON_ELITE).lerp(TOON_SLATE, 0.58);
      for (let i = 0; i < INTRO_SLASH_EVENTS.length; i++) {
        const ev = INTRO_SLASH_EVENTS[i];
        if (t >= ev.enemySpawnSec && t < ev.startSec) {
          const p = (t - ev.enemySpawnSec) / Math.max(0.1, ev.startSec - ev.enemySpawnSec);
          const ex = lerp(ev.enemyStartX, ev.enemyHitX, p);
          const ez = lerp(ev.enemyStartZ, ev.enemyHitZ, p);
          addEnemy(
            ev.kind,
            ex,
            1.18,
            ez,
            1.05,
            Math.atan2(-ex, -ez),
            _color,
            0,
            0
          );
        }
      }
    }

    // Background wave -> converging horde -> pile burial -> blast outward & clear cleanly behind white flash (11.7 -> 19.15s)
    if (t >= 11.7 && t < 19.15) {
      const hordeCount = this.isMobileDevice ? 36 : 46;
      const kinds: StandardEnemyKind[] = ['tetra_dart', 'octa_drone', 'cube_heavy', 'spike_star'];
      const blastT = Math.max(0, t - 18.0);
      const contractT = t >= 17.45 && t < 18.0 ? smoothstep(17.45, 18.0, t) : 0;

      for (let i = 0; i < hordeCount; i++) {
        const spawnT = 11.7 + (i % 12) * 0.22;
        if (t < spawnT) continue;
        const kind = kinds[i % kinds.length];
        const baseAng = (i / hordeCount) * Math.PI * 2 + Math.sin(i * 4.3) * 0.22;
        const approachProg = smoothstep(spawnT, 16.45 + (i % 5) * 0.08, Math.min(t, 17.45));
        const innerClusterR = 0.25 + (i % 7) * 0.28;
        let dist = lerp(22.0 + (i % 6) * 2.2, innerClusterR, approachProg);
        let yHeight = lerp(1.2, 0.75 + (i % 5) * 0.46, approachProg);

        if (contractT > 0) {
          dist = lerp(dist, 0.15 + (i % 4) * 0.12, contractT);
          yHeight = lerp(yHeight, 1.15, contractT);
        }
        if (blastT > 0) {
          dist += blastT * (18.5 + (i % 5) * 4.2);
          yHeight += blastT * ((i % 3) - 0.5) * 3.5;
        }

        const dissolveOut = blastT > 0 ? smoothstep(0.15, 1.65, blastT) : 0;
        const sc = (0.78 + (i % 3) * 0.18) * (1 - dissolveOut);
        if (sc <= 0.03) continue;

        const isFlashing = lastStandFlash > 0.35;
        if (isFlashing) {
          _color.copy(TOON_FLASH);
        } else {
          _color.copy(TOON_ELITE).lerp(TOON_SLATE, 0.56);
          if (blastT > 0) {
            _color.lerp(TOON_FLASH, smoothstep(0.0, 0.4, blastT));
          }
        }
        addEnemy(
          kind,
          Math.cos(baseAng) * dist,
          Math.max(0.4, yHeight),
          Math.sin(baseAng) * dist,
          sc,
          baseAng + Math.PI + t * 0.8,
          _color,
          blastT > 0 ? clamp01(blastT * 1.4) : 0,
          0
        );
      }
    }

    // 27.6–29.4s fallback visuals (used during Settings Replay; First Launch transitions straight to live engine at 27.6s)
    if (t >= 27.6) {
      const tinyFade = smoothstep(27.6, 28.3, t);
      for (let i = 0; i < 4; i++) {
        const ang = i * Math.PI * 0.5 + 0.6;
        const dist = lerp(23.0, 17.5, smoothstep(27.6, 29.4, t));
        addEnemy(
          'tetra_dart',
          Math.cos(ang) * dist,
          1.15,
          Math.sin(ang) * dist,
          0.92 * tinyFade,
          ang + Math.PI,
          TOON_SLATE,
          0,
          0
        );
      }
    }

    // -------------------------------------------------------------------------
    // 7. 3D Rupture Shockwave (8.45–9.55s) + 3D Core Explosion Shockwave (18–20s)
    // -------------------------------------------------------------------------
    let ringIdx = 0;
    let sphereIdx = 0;
    let postPulse = 0;

    // 3D Spatial Reality Rupture dome + crisp radial shock ring (replaces 2D glass overlay)
    if (t >= 8.45 && t < 9.55) {
      const rAge = t - 8.45;
      const rRad = 2.0 + rAge * 21.0;
      const rFade = 1 - smoothstep(0.25, 1.05, rAge);
      if (rFade > 0.02) {
        _pos.set(0, 0.9, 0);
        _quat.identity();
        _scale.set(rRad, 1, rRad);
        _mat4.compose(_pos, _quat, _scale);
        this.ringPool.setMatrixAt(ringIdx, _mat4);
        _color.setRGB(0.22, 0.95, rFade * 0.9);
        this.ringPool.setColorAt(ringIdx++, _color);

        _pos.set(0, 1.05, 0);
        _scale.setScalar(rRad * 0.42);
        _mat4.compose(_pos, _quat, _scale);
        this.sphereWavePool.setMatrixAt(sphereIdx, _mat4);
        _color.setRGB(0.35, 0.88, rFade * 0.72);
        this.sphereWavePool.setColorAt(sphereIdx++, _color);

        postPulse = Math.max(postPulse, rFade * 1.45);
      }
    }

    if (t >= 18.0 && t < 18.7) {
      const wAge = t - 18.0;
      const waveR = wAge * 19.5;
      const waveFade = 1 - smoothstep(0.25, 0.68, wAge);
      if (waveFade > 0.01) {
        this.introShockSphereMesh.visible = true;
        this.introShockSphereMesh.position.set(0, 1.2, 0);
        this.introShockSphereMesh.scale.setScalar(Math.max(0.2, waveR * 0.75));
        this.introShockSphereMat.opacity = waveFade * 0.82;

        this.introShockOuterMesh.visible = true;
        this.introShockOuterMesh.position.set(0, 1.2, 0);
        this.introShockOuterMesh.scale.setScalar(Math.max(0.2, waveR * 0.82));
        this.introShockOuterMesh.rotation.set(t * 0.9, t * 1.2, 0);
        this.introShockOuterMat.color.setHSL((t * 1.4) % 1, 0.85, 0.72);
        this.introShockOuterMat.opacity = waveFade * 0.48;

        _pos.set(0, 0.9, 0);
        _quat.identity();
        _scale.set(waveR, 1, waveR);
        _mat4.compose(_pos, _quat, _scale);
        this.ringPool.setMatrixAt(ringIdx, _mat4);
        _color.setRGB(0.2, 1.0 - wAge * 0.35, waveFade);
        this.ringPool.setColorAt(ringIdx++, _color);

        postPulse = waveFade * 2.2;
      }
    }

    // 26.2–27.25s: Electric radial shockwave accompanying the awakening lightning storm
    if (t >= 26.2 && t < 27.25) {
      const eAge = t - 26.2;
      const eRad = 1.6 + eAge * 26.0;
      const eFade = 1 - smoothstep(0.22, 1.02, eAge);
      if (eFade > 0.02) {
        _pos.set(0, 0.9, 0);
        _quat.identity();
        _scale.set(eRad, 1, eRad);
        _mat4.compose(_pos, _quat, _scale);
        this.ringPool.setMatrixAt(ringIdx, _mat4);
        _color.setRGB(0.28, 0.96, eFade);
        this.ringPool.setColorAt(ringIdx++, _color);

        postPulse = Math.max(postPulse, eFade * 1.75);
      }
    }

    this.ringPool.count = ringIdx;
    this.ringPool.instanceMatrix.needsUpdate = true;
    if (this.ringPool.instanceColor) this.ringPool.instanceColor.needsUpdate = true;
    this.sphereWavePool.count = sphereIdx;
    this.sphereWavePool.instanceMatrix.needsUpdate = true;
    if (this.sphereWavePool.instanceColor) this.sphereWavePool.instanceColor.needsUpdate = true;

    // Sync enemy & shard pools
    (Object.keys(this.enemyPools) as StandardEnemyKind[]).forEach((k) => {
      const cnt = enemyCounts[k];
      this.syncPoolCounts(this.enemyPools[k], cnt, true);
      if (cnt > 0) {
        this.enemyFractureAttrs[k].needsUpdate = true;
        this.enemyGlitchAttrs[k].needsUpdate = true;
      }
    });
    (Object.keys(this.shardPools) as ShardShape[]).forEach((s) => {
      this.syncPoolCounts(this.shardPools[s], shardCounts[s], true);
    });

    if (t >= 6.6 && t < 7.2) postPulse = Math.max(postPulse, 0.8);
    if (lastStandFlash > 0.05) postPulse = Math.max(postPulse, lastStandFlash * 0.95);

    const detonateScreenFlash = clamp01(lastStandFlash * 0.45 + explosionWhiteFlash);
    const introGrain = 0.028 * (1 - smoothstep(27.3, 28.5, t));
    this.presentFrame(t, postPulse, 0, detonateScreenFlash, introGrain);
  }

  renderGame(engine: MonolithEngine, dt: number): void {
    if (this.isContextUnavailable()) return;
    this.ensureGameplayPoolsReady();
    if (this.qualityConfig.minRenderIntervalMs > 0 && dt > 0 && engine.deathPhase === 'none') {
      const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (nowMs - this.lastGpuRenderMs < this.qualityConfig.minRenderIntervalMs) {
        return;
      }
      this.lastGpuRenderMs = nowMs;
    }
    this.advanceQualitySmoothing(dt, engine.config.arenaId);
    this.floorMesh.visible = true;
    this.fogOverlayMesh.visible =
      this.smoothFogQualityFactor > 0.015 &&
      (this.fogOverlayMat.uniforms.uFogReveal.value > 0.002 ||
        this.fogOverlayMat.uniforms.uDensity.value > 0.002);
    this.introHyperEdgeInst.count = 0;
    this.introShockSphereMesh.visible = false;
    this.introShockOuterMesh.visible = false;
    this.floorHoleUniforms.uGlitchIntensity.value =
      engine.deathPhase === 'none' ? engine.getOverflowIntensity() : 0;
    this.applyBiome(engine.config.biome, engine.config.arenaId);
    this.applyEnergyColor(
      engine.config.energyColorId,
      engine.config.tesseractColorId,
      engine.config.enchantColorId,
      engine.config.enchantEnabled
    );
    const deathZoom =
      engine.deathPhase === 'freeze'
        ? 1 - Math.min(1, engine.deathTimer / 0.55) * 0.08
        : engine.deathPhase === 'spasm'
          ? 0.92 - Math.min(1, (engine.deathTimer - 0.55) / 0.8) * 0.06
          : 1.0;

    // Smooth atmospheric fog gradient fade-in as the run begins
    if (dt > 0 && this.fogBlend < 1) {
      this.fogBlend = Math.min(1, this.fogBlend + dt * 0.62);
    }
    this.applyFogBlend(this.fogBlend);
    this.updateMapStyleDecor(engine.elapsedSec, engine.playerX, engine.playerZ);

    // Keep VFX shader time advancing smoothly during the 0 HP Tesseract death cinematic (50% slow-mo during 0.5s flash)!
    const vfxDeathOffset =
      engine.deathPhase === 'flash'
        ? 1.35 + (engine.deathTimer - 1.35) * 0.5
        : engine.deathPhase !== 'none'
          ? engine.deathTimer
          : 0;
    const vfxTime = engine.elapsedSec + vfxDeathOffset;

    this.fractureTimeUniform.value = vfxTime;
    this.beamShaderMat.uniforms.uTime.value = vfxTime;
    this.lanceTrailMat.uniforms.uTime.value = vfxTime;
    this.cubeTrailMat.uniforms.uTime.value = vfxTime;
    this.scytheGhostMat.uniforms.uTime.value = vfxTime;
    this.scytheSlashMat.uniforms.uTime.value = vfxTime;
    this.whipSlashMat.uniforms.uTime.value = vfxTime;
    this.whipScarGroundMat.uniforms.uTime.value = vfxTime;
    this.whipScarLightMat.uniforms.uTime.value = vfxTime;
    this.pendulumBreachGroundMat.uniforms.uTime.value = vfxTime;
    this.pendulumBreachSlashMat.uniforms.uTime.value = vfxTime;
    this.trailGroundMat.uniforms.uTime.value = vfxTime;
    this.trailCurtainMat.uniforms.uTime.value = vfxTime;
    this.monolithCrackMat.uniforms.uTime.value = vfxTime;
    this.enemyOrbShaderMat.uniforms.uTime.value = vfxTime;
    this.luminousOrbMat.uniforms.uTime.value = vfxTime;
    this.vortexRingMat.uniforms.uTime.value = vfxTime;
    this.ringShaderMat.uniforms.uTime.value = vfxTime;
    this.sphereWaveShaderMat.uniforms.uTime.value = vfxTime;
    this.arcShaderMat.uniforms.uTime.value = vfxTime;
    this.telegraphShaderMat.uniforms.uTime.value = vfxTime;
    this.slamTelegraphMat.uniforms.uTime.value = vfxTime;
    this.forcefieldDomeMat.uniforms.uTime.value = vfxTime;
    this.auroraPulseMat.uniforms.uTime.value = vfxTime;
    this.teslaZoneMat.uniforms.uTime.value = vfxTime;
    this.chronoDialMat.uniforms.uTime.value = vfxTime;
    this.flareShaderMat.uniforms.uTime.value = vfxTime;
    this.guillotineFrameMat.uniforms.uTime.value = vfxTime;
    this.resonanceHaloMat.uniforms.uTime.value = vfxTime;
    this.minkowskiOuterMat.uniforms.uTime.value = vfxTime;
    weaponChromaticUniforms.uTime.value = vfxTime;
    this.constellationStarPool.count = 0;
    this.syncPoolCounts(this.lockedSpherePool, 0);
    this.syncPoolCounts(this.weaponPlinthPool, 0);
    this.syncPoolCounts(this.weaponPylonSpirePool, 0);
    this.syncInstancedMesh(this.weaponPylonHaloPool, 0);
    this.syncPoolCounts(this.weaponCrystalPool, 0);
    if (this.meritShrineGroup) this.meritShrineGroup.visible = false;
    if (this.lobbySanctuaryGroup) this.lobbySanctuaryGroup.visible = false;
    if (this.sanctuaryDropPool) this.syncInstancedMesh(this.sanctuaryDropPool, 0);
    if (this.shrineShatterDebrisPool) this.syncPoolCounts(this.shrineShatterDebrisPool, 0);
    if (this.shrineShatterEnergyPool) this.syncInstancedMesh(this.shrineShatterEnergyPool, 0);

    const camDt = dt > 0 ? Math.min(0.05, dt) : 0;
    if (camDt > 0) {
      const camAlpha = 1 - Math.exp(-13 * camDt);
      this.camX += (engine.playerX - this.camX) * camAlpha;
      this.camZ += (engine.playerZ - this.camZ) * camAlpha;
    }

    const shakeActive = this.screenShakeEnabled;
    let camFocusX = this.camX;
    let camFocusY = 0;
    let camFocusZ = this.camZ;
    let camPosX = this.camX + 42;
    let camPosY = 38;
    let camPosZ = this.camZ + 42;

    if (this.cameraMode !== 'fixed' && engine.deathPhase === 'none') {
      const isCin = this.cameraMode === 'cinematic';
      if (camDt > 0) {
        // 1. Track level-up & boss-spawn dramatic camera pulses
        if (engine.level > this.camLastLevel) {
          if (this.camLastLevel > 0) {
            this.camEventZoomTimer = isCin ? 0.95 : 0.72;
          }
          this.camLastLevel = engine.level;
        }
        if (this.camEventZoomTimer > 0) {
          this.camEventZoomTimer = Math.max(0, this.camEventZoomTimer - camDt);
        }
        if (this.camBossRevealTimer > 0) {
          this.camBossRevealTimer = Math.max(0, this.camBossRevealTimer - camDt);
        }

        // Scan active bosses (zero-allocation linear pass)
        let nearestBoss: (typeof engine.enemies)[number] | null = null;
        let nearestBossDistSq = Infinity;
        let bossCount = 0;
        for (let i = 0; i < engine.enemies.length; i++) {
          const en = engine.enemies[i];
          if (en.isBoss && en.hp > 0) {
            bossCount++;
            const bx = en.x - engine.playerX;
            const bz = en.z - engine.playerZ;
            const d2 = bx * bx + bz * bz;
            if (d2 < nearestBossDistSq) {
              nearestBossDistSq = d2;
              nearestBoss = en;
            }
          }
        }
        if (nearestBoss && nearestBoss.id !== this.camBossRevealId) {
          this.camBossRevealId = nearestBoss.id;
          this.camBossRevealTimer = isCin ? 1.85 : 1.4;
        } else if (bossCount === 0) {
          this.camBossRevealId = -1;
        }

        // 2. Sustained-motion filtered velocity with deadzone (prevents L/R or U/D tap spam from counter-scrolling the camera)
        this.camSmoothVx = THREE.MathUtils.damp(this.camSmoothVx, engine.playerVx, 2.4, camDt);
        this.camSmoothVz = THREE.MathUtils.damp(this.camSmoothVz, engine.playerVz, 2.4, camDt);
        const spd = Math.hypot(this.camSmoothVx, this.camSmoothVz);
        const spdNorm = Math.max(0, Math.min(1, (spd - 1.6) / 8.5));
        const maxLead = isCin ? 5.0 : 3.35;
        let targetLeadX = 0;
        let targetLeadZ = 0;
        if (spdNorm > 0.001 && spd > 0.01) {
          const leadMag = maxLead * spdNorm;
          targetLeadX = (this.camSmoothVx / spd) * leadMag;
          targetLeadZ = (this.camSmoothVz / spd) * leadMag;
        }
        const leadLambda = isCin ? 2.4 : 2.8;
        this.camLeadX = THREE.MathUtils.damp(this.camLeadX, targetLeadX, leadLambda, camDt);
        this.camLeadZ = THREE.MathUtils.damp(this.camLeadZ, targetLeadZ, leadLambda, camDt);

        // 3. Smooth Boss arrival & duel framing bias
        let targetBossBiasX = 0;
        let targetBossBiasZ = 0;
        if (nearestBoss) {
          const bx = nearestBoss.x - engine.playerX;
          const bz = nearestBoss.z - engine.playerZ;
          const bDist = Math.hypot(bx, bz);
          if (bDist > 0.5) {
            const revealWeight = this.camBossRevealTimer > 0 ? Math.min(1, this.camBossRevealTimer / 1.1) : 0;
            const duelWeight = bDist < 28 ? (1 - bDist / 28) * (isCin ? 0.95 : 0.65) : 0;
            const biasMag = Math.min(
              bDist * 0.32,
              revealWeight * (isCin ? 3.0 : 1.9) + duelWeight
            );
            targetBossBiasX = (bx / bDist) * biasMag;
            targetBossBiasZ = (bz / bDist) * biasMag;
          }
        }
        this.camBossBiasX = THREE.MathUtils.damp(this.camBossBiasX, targetBossBiasX, 1.8, camDt);
        this.camBossBiasZ = THREE.MathUtils.damp(this.camBossBiasZ, targetBossBiasZ, 1.8, camDt);

        // 4. Silky adaptive tactical zoom breathing (zero rapid pumping)
        const hordeRatio = Math.min(1, engine.enemies.length / 85);
        const overflow = engine.getOverflowIntensity();
        let targetZoom =
          1.0 +
          spdNorm * (isCin ? 0.036 : 0.024) +
          hordeRatio * (isCin ? 0.045 : 0.032) +
          overflow * (isCin ? 0.028 : 0.018);
        if (this.camBossRevealTimer > 0) {
          targetZoom -= isCin ? 0.055 : 0.036;
        } else if (this.camEventZoomTimer > 0) {
          targetZoom -= isCin ? 0.045 : 0.028;
        }
        if (engine.frenzyTimer > 0 || engine.chronosTimer > 0) {
          targetZoom -= isCin ? 0.035 : 0.022;
        }
        targetZoom = THREE.MathUtils.clamp(targetZoom, isCin ? 0.92 : 0.95, isCin ? 1.09 : 1.06);
        this.camZoomMult = THREE.MathUtils.damp(this.camZoomMult, targetZoom, 1.45, camDt);

        // 5. Gentle, comfortable 3D perspective glide (driven by sustained filtered velocity)
        const latDir = spd > 0.01 ? (-this.camSmoothVx + this.camSmoothVz) * 0.70710678 / spd : 0;
        const latVel = latDir * spdNorm * 10.5;
        const maxYaw = isCin ? 0.052 : 0.03;
        const idleWave =
          Math.sin(vfxTime * 0.38) *
          (isCin ? 0.012 : 0.005) *
          (0.35 + overflow * 0.8 + (bossCount > 0 ? 0.4 : 0));
        const targetYaw = THREE.MathUtils.clamp(latVel * (isCin ? 0.004 : 0.0022) + idleWave, -maxYaw, maxYaw);
        this.camYawOffset = THREE.MathUtils.damp(this.camYawOffset, targetYaw, 1.65, camDt);

        const targetElev =
          -spdNorm * (isCin ? 3.0 : 1.7) -
          (bossCount > 0 ? (isCin ? 1.4 : 0.75) : 0) +
          hordeRatio * (isCin ? 2.0 : 1.45) -
          (this.camBossRevealTimer > 0 ? (isCin ? 1.6 : 0.9) : 0);
        this.camElevOffset = THREE.MathUtils.damp(this.camElevOffset, targetElev, 1.55, camDt);

        // Critically-damped impact recoil with anti-spam cooldown (strong thud without oscillatory bounce)
        if (this.camRecoilCooldown > 0) {
          this.camRecoilCooldown = Math.max(0, this.camRecoilCooldown - camDt);
        }
        if (shakeActive) {
          const shakeJump = Math.max(0, engine.screenShake - this.camLastObservedShake);
          if (shakeJump > 0.35 && this.camRecoilCooldown <= 0) {
            this.camRecoilCooldown = 0.22;
            this.camRecoilSign = -this.camRecoilSign;
            const kick = Math.min(3.8, shakeJump * (isCin ? 1.15 : 0.88));
            const kickAngle = engine.playerHeading + this.camRecoilSign * 0.85;
            this.camImpulseVx -= Math.cos(kickAngle) * kick * 5.2;
            this.camImpulseVz -= Math.sin(kickAngle) * kick * 5.2;
            this.camImpulseVy -= kick * 3.4;
          }
        } else {
          this.camImpulseVx = 0;
          this.camImpulseVy = 0;
          this.camImpulseVz = 0;
          this.camImpulseX = 0;
          this.camImpulseY = 0;
          this.camImpulseZ = 0;
        }
        this.camLastObservedShake = engine.screenShake;

        // Critically-damped spring (stiffness 135, damping 24 -> crisp punch & silky settle, zero bounce)
        const spK = 135;
        const spD = 24;
        this.camImpulseVx += (-spK * this.camImpulseX - spD * this.camImpulseVx) * camDt;
        this.camImpulseVy += (-spK * this.camImpulseY - spD * this.camImpulseVy) * camDt;
        this.camImpulseVz += (-spK * this.camImpulseZ - spD * this.camImpulseVz) * camDt;
        this.camImpulseX = THREE.MathUtils.clamp(this.camImpulseX + this.camImpulseVx * camDt, -2.2, 2.2);
        this.camImpulseY = THREE.MathUtils.clamp(this.camImpulseY + this.camImpulseVy * camDt, -1.6, 1.6);
        this.camImpulseZ = THREE.MathUtils.clamp(this.camImpulseZ + this.camImpulseVz * camDt, -2.2, 2.2);

        // Ultra-subtle, smooth banking roll (no jerk on direction spam)
        const maxRoll = isCin ? 0.011 : 0.006;
        const turnRoll = THREE.MathUtils.clamp(
          latVel * (isCin ? 0.00075 : 0.0004),
          -maxRoll,
          maxRoll
        );
        this.camRollRad = THREE.MathUtils.damp(this.camRollRad, turnRoll, 2.8, camDt);
      }

      camFocusX = this.camX + this.camLeadX + this.camBossBiasX;
      camFocusY = this.camBossRevealTimer > 0 ? 0.2 : 0;
      camFocusZ = this.camZ + this.camLeadZ + this.camBossBiasZ;

      const az = Math.PI * 0.25 + this.camYawOffset;
      const camR = 59.39697; // hypot(42, 42)
      camPosX = camFocusX + Math.cos(az) * camR + this.camImpulseX;
      camPosY = 38 + this.camElevOffset + this.camImpulseY;
      camPosZ = camFocusZ + Math.sin(az) * camR + this.camImpulseZ;
    } else {
      // Classic locked isometric view (or dramatic death freeze/spasm zoom)
      if (camDt > 0) {
        this.camSmoothVx = THREE.MathUtils.damp(this.camSmoothVx, 0, 5.0, camDt);
        this.camSmoothVz = THREE.MathUtils.damp(this.camSmoothVz, 0, 5.0, camDt);
        this.camZoomMult = THREE.MathUtils.damp(this.camZoomMult, 1.0, 5.0, camDt);
        this.camLeadX = THREE.MathUtils.damp(this.camLeadX, 0, 5.0, camDt);
        this.camLeadZ = THREE.MathUtils.damp(this.camLeadZ, 0, 5.0, camDt);
        this.camBossBiasX = THREE.MathUtils.damp(this.camBossBiasX, 0, 5.0, camDt);
        this.camBossBiasZ = THREE.MathUtils.damp(this.camBossBiasZ, 0, 5.0, camDt);
        this.camYawOffset = THREE.MathUtils.damp(this.camYawOffset, 0, 5.0, camDt);
        this.camElevOffset = THREE.MathUtils.damp(this.camElevOffset, 0, 5.0, camDt);
        this.camRollRad = THREE.MathUtils.damp(this.camRollRad, 0, 6.0, camDt);
      }
      camFocusX = this.camX;
      camFocusY = engine.deathPhase !== 'none' ? 0.35 : 0;
      camFocusZ = this.camZ;
      camPosX = camFocusX + 42;
      camPosY = 38;
      camPosZ = camFocusZ + 42;
    }

    this.updateFrustum(engine.frustumHalfH * deathZoom * this.camZoomMult);

    if (shakeActive) {
      if (camDt > 0) {
        this.camTrauma = Math.max(Math.max(0, this.camTrauma - camDt * 7.5), engine.screenShake);
      } else {
        this.camTrauma = Math.max(this.camTrauma, engine.screenShake);
      }
    } else {
      this.camTrauma = 0;
    }
    const effectiveShake = shakeActive ? Math.max(engine.screenShake, this.camTrauma) : 0;
    const shakeModeGain = this.cameraMode === 'cinematic' ? 1.05 : this.cameraMode === 'dynamic' ? 0.85 : 0.75;
    const shakeAmp = effectiveShake > 0.04 ? effectiveShake * 0.215 * shakeModeGain : 0;
    const shake =
      shakeAmp > 0
        ? (Math.sin(vfxTime * 54.0) * 0.55 + (Math.random() - 0.5) * 0.9) * shakeAmp
        : 0;
    const shakeY =
      shakeAmp > 0
        ? (Math.cos(vfxTime * 64.0) * 0.5 + (Math.random() - 0.5) * 0.8) * shakeAmp * 0.72
        : 0;
    const shakeZ =
      shakeAmp > 0
        ? (Math.cos(vfxTime * 48.0) * 0.55 + (Math.random() - 0.5) * 0.9) * shakeAmp
        : 0;
    // Keep rotational shake ultra-minimal so big seismic shakes stay punchy without causing nausea
    const traumaRoll =
      shakeAmp > 0
        ? Math.sin(vfxTime * 41.0) * Math.min(0.0085, effectiveShake * 0.0011 * shakeModeGain)
        : 0;
    const totalRoll = (engine.deathPhase === 'none' ? this.camRollRad : 0) + traumaRoll;

    if (Math.abs(totalRoll) > 0.0002) {
      this._camFwdVec
        .set(camFocusX - camPosX, camFocusY - camPosY, camFocusZ - camPosZ)
        .normalize();
      this._camUpTiltVec.set(0, 1, 0).applyAxisAngle(this._camFwdVec, totalRoll);
      this.camera.up.copy(this._camUpTiltVec);
    } else {
      this.camera.up.set(0, 1, 0);
    }

    this.camera.position.set(camPosX + shake, camPosY + shakeY, camPosZ + shakeZ);
    this.camera.lookAt(camFocusX + shake * 0.72, camFocusY + shakeY * 0.55, camFocusZ + shakeZ * 0.72);
    this.camera.updateMatrixWorld();
    this.syncCameraProjectionBasis(camFocusX, camFocusY, camFocusZ);

    this.keyLight.position.set(camFocusX + 22, 38, camFocusZ + 16);
    this.keyLight.target.position.set(camFocusX, 0, camFocusZ);
    this.abyssLight.position.set(engine.playerX, 6.8, engine.playerZ);
    this.tesseractEnergyLight.position.set(engine.playerX, 2.0, engine.playerZ);
    this.tesseractLightHalo.position.set(engine.playerX, 0.042, engine.playerZ);
    this.tesseractLightHalo.visible = engine.hp > 0;
    this.tesseractLightHaloMat.uniforms.uTime.value = engine.elapsedSec;

    // Populate optimized 16-source analytic dynamic light pool in Abyss (works identically across ultra_low -> high!)
    if (engine.config.arenaId === 'abyss') {
      abyssLightUniforms.uAbyssMode.value = 1.0;
      let lIdx = 0;
      const lights = abyssLightUniforms.uAbyssLights.value;
      const lCols = abyssLightUniforms.uAbyssLightColors.value;

      // 1. Local Player luminous halo (focused, atmospheric radius; never over-saturates)
      const pPal = getEnergyColorDef(engine.config.energyColorId).palette;
      _abyssColTmp.setHex(pPal.primaryHex).lerp(_introWhiteCol, 0.12);
      lights[lIdx].set(engine.playerX, engine.playerZ, 10.5, 0.85);
      lCols[lIdx].set(_abyssColTmp.r, _abyssColTmp.g, _abyssColTmp.b);
      lIdx++;

      // 2. Co-op Remote Players
      const coopRemotes = engine.getRemotePlayers();
      for (let r = 0; r < coopRemotes.length && lIdx < 5; r++) {
        const rp = coopRemotes[r];
        if (!rp.connected || rp.status === 'ghost') continue;
        const rPal = getEnergyColorDef(rp.energyColorId).palette;
        _abyssColTmp.setHex(rPal.primaryHex).lerp(_introWhiteCol, 0.10);
        lights[lIdx].set(rp.renderX, rp.renderZ, 8.5, 0.65);
        lCols[lIdx].set(_abyssColTmp.r, _abyssColTmp.g, _abyssColTmp.b);
        lIdx++;
      }

      // 3. Active Solar Beams (warm blazing corridor glow in fixed analytic pool)
      for (let sbIdx = 0; sbIdx < engine.solarBeam.beams.length && lIdx < 8; sbIdx++) {
        const sb = engine.solarBeam.beams[sbIdx];
        if (sb.phase === 'cooldown') continue;
        const midDist = sb.phase === 'firing' ? Math.min(20, sb.length * 0.25) : 0;
        const sx = sb.ox + Math.cos(sb.angle) * midDist;
        const sz = sb.oz + Math.sin(sb.angle) * midDist;
        lights[lIdx].set(sx, sz, sb.phase === 'firing' ? 10.5 : 7.2, sb.phase === 'firing' ? 0.72 : 0.45);
        lCols[lIdx].set(1.0, 0.62, 0.16);
        lIdx++;
      }

      // 4. Active Lasers & Beams (soft clamped light streaks)
      for (let bIdx = 0; bIdx < engine.beams.length && lIdx < 11; bIdx++) {
        const bm = engine.beams[bIdx];
        const mx = (bm.x1 + bm.x2) * 0.5;
        const mz = (bm.z1 + bm.z2) * 0.5;
        if (!this.isWorldVisible(mx, mz, 14, 4)) continue;
        const isEnemy = bm.kind === 'enemy_laser' || bm.kind === 'chrono_stasis_beam';
        _abyssColTmp
          .setHex(
            bm.kind === 'chrono_stasis_beam'
              ? 0x38bdf8
              : isEnemy
                ? 0xff2b55
                : bm.visualColorHex ?? pPal.glowHex
          )
          .lerp(_introWhiteCol, 0.08);
        const fade = Math.max(0.25, bm.life / Math.max(0.05, bm.maxLife));
        lights[lIdx].set(mx, mz, isEnemy ? 7.2 : 5.8, (isEnemy ? 0.55 : 0.45) * fade);
        lCols[lIdx].set(_abyssColTmp.r, _abyssColTmp.g, _abyssColTmp.b);
        lIdx++;
      }

      // 4b. Active Boss glow in fixed analytic light pool
      for (let eIdx = 0; eIdx < engine.enemies.length && lIdx < 12; eIdx++) {
        const be = engine.enemies[eIdx];
        if (!be.isBoss || be.hp <= 0) continue;
        if (!this.isWorldVisible(be.x, be.z, 14, 6)) continue;
        const sFlash = Math.max(0, 1 - be.spawnAnim / 0.9);
        lights[lIdx].set(be.x, be.z, 9.5 + sFlash * 3.0, 0.65 + sFlash * 0.35);
        lCols[lIdx].set(1.0, 0.42 + sFlash * 0.2, 0.36 + sFlash * 0.2);
        lIdx++;
      }

      // 4c. Active Projectiles: spatially de-duplicated and strictly clamped to avoid blinding light stacks
      const maxProjLights = Math.min(MAX_ABYSS_LIGHTS, lIdx + 4);
      for (let pIdx = 0; pIdx < engine.projectiles.length && lIdx < maxProjLights; pIdx++) {
        const pr = engine.projectiles[pIdx];
        if (pr.kind === 'mortar_shell' && pr.y > 14) continue;
        if (!this.isWorldVisible(pr.x, pr.z, 8, 3)) continue;
        // Avoid stacking lights directly on top of player's existing halo
        const pDistSq = (pr.x - engine.playerX) * (pr.x - engine.playerX) + (pr.z - engine.playerZ) * (pr.z - engine.playerZ);
        if (pDistSq < 2.5 * 2.5) continue;
        // Check distance against already added lights to prevent multi-shot clustering blowout
        let tooClose = false;
        for (let k = 0; k < lIdx; k++) {
          const lk = lights[k];
          const dSq = (pr.x - lk.x) * (pr.x - lk.x) + (pr.z - lk.y) * (pr.z - lk.y);
          if (dSq < 2.0 * 2.0) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;

        const isHostile =
          pr.kind === 'enemy_orb' || pr.kind === 'enemy_lob' || pr.kind === 'enemy_arrow';
        _abyssColTmp.setHex(
          pr.kind === 'enemy_lob'
            ? 0xff8a24
            : isHostile
              ? 0xff3055
              : pr.visualColorHex ?? pPal.primaryHex
        ).lerp(_introWhiteCol, 0.08);
        lights[lIdx].set(pr.x, pr.z, isHostile ? 4.2 : 4.6, isHostile ? 0.40 : 0.35);
        lCols[lIdx].set(_abyssColTmp.r, _abyssColTmp.g, _abyssColTmp.b);
        lIdx++;
      }

      // Zero out all unused light slots so previous frame coordinates / intensities never persist
      for (let r = lIdx; r < MAX_ABYSS_LIGHTS; r++) {
        lights[r].set(0, 0, 0.001, 0.0);
        lCols[r].set(0, 0, 0);
      }
      abyssLightUniforms.uAbyssLightCount.value = lIdx;
    } else {
      abyssLightUniforms.uAbyssMode.value = 0.0;
      abyssLightUniforms.uAbyssLightCount.value = 0;
      const lights = abyssLightUniforms.uAbyssLights.value;
      const lCols = abyssLightUniforms.uAbyssLightColors.value;
      for (let r = 0; r < MAX_ABYSS_LIGHTS; r++) {
        lights[r].set(0, 0, 0.001, 0.0);
        lCols[r].set(0, 0, 0);
      }
    }

    this.floorMesh.position.set(camFocusX, 0, camFocusZ);
    const tileWorldSize = 240 / (this.floorTex.repeat.x || 14);
    this.floorTex.offset.set(camFocusX / tileWorldSize, -camFocusZ / tileWorldSize);
    this.floorHoleUniforms.uHolesEnabled.value =
      engine.config.arenaId === 'colossal_island' ? 1 : 0;
    this.floorHoleUniforms.uHoleTime.value = engine.elapsedSec;
    if (engine.config.arenaId === 'colossal_island') {
      const hOff = getColossalHoleSeedOffset(engine.arenaSeed);
      this.floorHoleUniforms.uHoleOffset.value.set(hOff.ox, hOff.oz);
    }
    this.fogOverlayMesh.position.set(camFocusX, 3.8, camFocusZ);
    this.fogOverlayMat.uniforms.uTime.value = engine.elapsedSec;
    this.fogOverlayMat.uniforms.uCamOffset.value.set(camFocusX, camFocusZ);
    this.applyAtmosphericEventVisuals(engine);

    this.updateArchitecturalPlinths(
      camFocusX,
      camFocusZ,
      engine.config.arenaId,
      engine.arenaSeed,
      true
    );

    const hpLossRatio = 1 - Math.max(0, engine.hp) / Math.max(1, engine.maxHp);
    const spasmIntensity =
      engine.deathPhase === 'spasm'
        ? Math.min(1, Math.max(0.15, (engine.deathTimer - 0.6) / 0.8))
        : 0;
    const enableColumnXray = engine.config.arenaId !== 'base';
    const localCoopStatus = engine.getLocalCoopStatus();
    const isLocalGhost = localCoopStatus === 'ghost';
    const shieldReady =
      ((engine.passiveRanks.passive_thorns ?? 0) > 0 && engine.shieldCooldown <= 0) ||
      engine.coopLevelUpShield;

    const tesseractVisible = engine.deathPhase !== 'flash' && engine.deathPhase !== 'done';
    this.tesseractGroup.visible = tesseractVisible;
    if (tesseractVisible) {
      this.updateHollowTesseract(
        engine.playerX,
        engine.playerZ,
        engine.elapsedSec + this.runTimeOffset + (engine.deathPhase !== 'none' ? engine.deathTimer : 0),
        engine.playerHeading,
        engine.getFormTier(),
        engine.invulnTimer > 0.14 && engine.deathPhase === 'none' && !isLocalGhost && !engine.coopLevelUpShield,
        engine.playerScale,
        engine.config.tesseractColorId,
        engine.config.tesseractMaterialId,
        engine.config.energyColorId,
        enableColumnXray,
        hpLossRatio,
        spasmIntensity,
        dt,
        engine.config.enchantEnabled,
        engine.config.enchantColorId,
        shieldReady,
        engine.shieldHitTimer,
        engine.shieldReloadFlashTimer,
        isLocalGhost
      );
    }

    // Deactivate 2D floor hex ring in favor of the 3D Aegis outer hypercube shell
    this.shieldRingMesh.visible = false;
    if (engine.aegisRelicTimer > 0) {
      const aegisFade = engine.aegisRelicTimer < 1.0 ? 0.48 + 0.52 * Math.sin(vfxTime * 28) : 1.0;
      this.aegisDomeMesh.visible = true;
      this.aegisDomeMesh.position.set(engine.playerX, 1.04 * engine.playerScale, engine.playerZ);
      this.aegisDomeMesh.rotation.set(0, 0, 0);
      const domeScale = engine.playerScale * (1.0 + Math.sin(vfxTime * 5.6) * 0.03);
      this.aegisDomeMesh.scale.setScalar(domeScale);
      this.aegisOuterCage.rotation.set(vfxTime * 0.42, vfxTime * 0.85, vfxTime * 0.24);
      this.aegisInnerCage.rotation.set(-vfxTime * 0.65, -vfxTime * 1.15, vfxTime * 0.52);
      this.aegisFloorFrame.rotation.set(0, vfxTime * 0.45, 0);
      this.aegisDomeMat.color.setHex(0x2563eb);
      this.aegisDomeMat.opacity = 0.14 * aegisFade;
      this.aegisOuterCageMat.color.setHex(0x0e0e10);
      this.aegisOuterCageMat.opacity = 0.88 * aegisFade;
      this.aegisInnerCageMat.color.setHex(0xffffff);
      this.aegisInnerCageMat.opacity = 0.94 * aegisFade;
      this.aegisFloorMat.color.setHex(0x2563eb);
      this.aegisFloorMat.opacity = 0.84 * aegisFade;
    } else if (engine.coopLevelUpShield) {
      this.aegisDomeMesh.visible = true;
      this.aegisDomeMesh.position.set(engine.playerX, 1.08 * engine.playerScale, engine.playerZ);
      this.aegisDomeMesh.rotation.set(0, 0, 0);
      const domeScale = engine.playerScale * (1.06 + Math.sin(vfxTime * 5.0) * 0.04);
      this.aegisDomeMesh.scale.setScalar(domeScale);
      this.aegisOuterCage.rotation.set(vfxTime * 0.3, vfxTime * 0.72, vfxTime * 0.2);
      this.aegisInnerCage.rotation.set(-vfxTime * 0.5, -vfxTime * 0.9, vfxTime * 0.35);
      this.aegisFloorFrame.rotation.set(0, -vfxTime * 0.35, 0);
      this.aegisDomeMat.color.setHex(0xf59e0b);
      this.aegisDomeMat.opacity = 0.16 + 0.05 * Math.sin(vfxTime * 6.0);
      this.aegisOuterCageMat.color.setHex(0x0e0e10);
      this.aegisOuterCageMat.opacity = 0.86;
      this.aegisInnerCageMat.color.setHex(0xfef3c7);
      this.aegisInnerCageMat.opacity = 0.92;
      this.aegisFloorMat.color.setHex(0xf59e0b);
      this.aegisFloorMat.opacity = 0.86;
    } else {
      this.aegisDomeMesh.visible = false;
    }

    if (engine.colossusTimer > 0) {
      const colFade = engine.colossusTimer < 1.2 ? 0.45 + 0.55 * Math.sin(vfxTime * 26) : 1.0;
      const expandPulse = 1.0 + 0.12 * Math.sin(vfxTime * 4.2);
      this.colossusFrameGroup.visible = true;
      this.colossusFrameGroup.position.set(engine.playerX, 0.08, engine.playerZ);
      this.colossusFrameGroup.scale.setScalar(engine.playerScale);
      this.colossusOuterRing.rotation.y = vfxTime * 0.65;
      this.colossusOuterRing.scale.setScalar(expandPulse);
      this.colossusInnerRing.rotation.y = -vfxTime * 0.48 + Math.PI * 0.25;
      this.colossusInnerRing.scale.setScalar(0.95 + 0.07 * Math.cos(vfxTime * 4.2));
      this.colossusOuterMat.opacity = 0.92 * colFade;
      this.colossusInnerMat.opacity = 0.72 * colFade;
    } else {
      this.colossusFrameGroup.visible = false;
    }

    let shadowIdx = 0;

    const counts = this._enemyCounts;
    for (let k = 0; k < STANDARD_ENEMY_KINDS.length; k++) {
      counts[STANDARD_ENEMY_KINDS[k]] = 0;
    }
    for (let c = 0; c < CHIMERA_CROWN_KINDS.length; c++) {
      this.chimeraCrownCounts[CHIMERA_CROWN_KINDS[c]] = 0;
    }
    for (let r = 0; r < this.bossRigPool.length; r++) {
      this.bossRigPool[r].assignedId = -1;
      this.bossRigPool[r].group.visible = false;
    }

    let activeBossVisible = false;

    let invulnBossCount = 0;
    for (let i = 0; i < engine.enemies.length; i++) {
      const e = engine.enemies[i];
      const spawnScale = Math.min(1, e.spawnAnim / 0.3);

      if (e.isBoss || isBossKind(e.kind)) {
        const bKind = e.kind as BossKind;
        const rig = this.acquireBossRig(bKind, e.id);
        const isInvuln = !!(e.invulnTimer && e.invulnTimer > 0);
        const invulnPulse = isInvuln ? 1 + Math.sin(vfxTime * 20) * 0.028 : 1;
        const bossScale = spawnScale * (e.scaleMult ?? 1) * invulnPulse;
        const jumpY = e.jumpHeight ?? 0;
        const jumpShadowScale = Math.max(0.42, 1 - jumpY * 0.08);
        const hpRatio = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
        const dmgRatio = 1 - hpRatio;
        if (!activeBossVisible) {
          this.bossFractureUniform.value = dmgRatio;
          this.bossGlitchUniform.value = e.modifier === 'glitch' ? 1 : 0;
        }
        activeBossVisible = true;
        rig.group.visible = true;
        rig.group.rotation.y = 0;
        // Cinematic spawn drop/slam curve + breathing hover
        const spawnDrop = Math.max(0, 1 - e.spawnAnim / 0.55);
        const spawnEase = spawnDrop * spawnDrop * 4.5;
        const bossY = rig.baseY + jumpY + spawnEase + Math.sin(engine.elapsedSec * 1.9 + e.id * 0.7) * 0.16;
        rig.group.position.set(e.x, bossY, e.z);
        rig.group.scale.setScalar(bossScale);
        if (rig.outerSigil) {
          rig.outerSigil.rotation.z = -engine.elapsedSec * 0.42;
        }
        if (rig.sigilMat) {
          rig.sigilMat.opacity = 0.42 + dmgRatio * 0.30 + Math.sin(vfxTime * 3.8 + e.id) * 0.12;
        }
        if (rig.auraBeam && rig.auraMat) {
          const spawnBeam = Math.max(0, 1 - e.spawnAnim / 1.15);
          const enragedGlow = hpRatio < 0.38 ? 0.12 + 0.08 * Math.sin(vfxTime * 6.5) : 0;
          const beamAlpha = Math.max(spawnBeam * spawnBeam * 0.55, enragedGlow);
          rig.auraBeam.visible = beamAlpha > 0.01;
          rig.auraMat.opacity = beamAlpha;
          rig.auraBeam.scale.set(0.85 + spawnBeam * 0.65, 1, 0.85 + spawnBeam * 0.65);
        }
        if (rig.accentLight) {
          const spawnFlash = Math.max(0, 1 - e.spawnAnim / 0.9);
          rig.accentLight.intensity = 0.85 + dmgRatio * 0.65 + spawnFlash * 3.2;
        }
        this.animateBossRig(rig, engine.elapsedSec, (e.id % 17) * 0.37);

        if (isInvuln && invulnBossCount < this._invulnBosses.length) {
          const slot = this._invulnBosses[invulnBossCount++];
          slot.x = e.x;
          slot.y = Math.max(0.25, jumpY * 0.85);
          slot.z = e.z;
          slot.r = Math.max(2.6, e.radius * 1.65);
        }

        if (shadowIdx < MAX_SHADOWS) {
          _pos.set(e.x, 0.02, e.z);
          _quat.identity();
          _scale.set(
            rig.shadowSize * bossScale * jumpShadowScale,
            1,
            rig.shadowSize * bossScale * jumpShadowScale
          );
          _mat4.compose(_pos, _quat, _scale);
          this.shadowPool.setMatrixAt(shadowIdx++, _mat4);
        }
        continue;
      }

      if (!this.isWorldVisible(e.x, e.z, e.radius * 1.45 * spawnScale + 0.5, e.radius * 3.5)) {
        continue;
      }

      const stdKind = e.kind as StandardEnemyKind;
      const pool = this.enemyPools[stdKind];
      const idx = counts[stdKind];
      if (idx >= MAX_ENEMY_PER_TYPE) continue;
      counts[stdKind] = idx + 1;

      const cSpec = e.chimeraSpec;
      const giantAuraScale = e.auraGiantStrength && e.auraGiantStrength > 0 ? 1.22 : 1.0;
      const ampScale = e.ampStacks && e.ampStacks > 0 ? 1 + Math.min(10, e.ampStacks) * 0.055 : 1.0;
      const s = e.radius * 1.25 * spawnScale * giantAuraScale * ampScale;

      const yMult = cSpec ? cSpec.sy : 1;
      const yBob =
        (stdKind === 'obelisk_colossus' ||
        stdKind === 'pylon_warden' ||
        stdKind === 'pylon_tesla' ||
        stdKind === 'pylon_amplifier'
          ? 1.62 * s + Math.sin(engine.elapsedSec * 1.8 + e.id) * 0.08
          : stdKind === 'chrono_warden' ||
              stdKind === 'chrono_sniper' ||
              stdKind === 'chrono_lancer' ||
              stdKind === 'chrono_phantom' ||
              stdKind === 'chrono_dialist' ||
              stdKind === 'chrono_echo'
            ? 1.38 * s + Math.sin(engine.elapsedSec * 2.5 + e.id) * 0.14
            : stdKind === 'prism_turret' ||
              stdKind === 'chrono_sentinel' ||
              stdKind === 'octa_prism' ||
              stdKind === 'octa_summoner' ||
              stdKind === 'octa_shielder'
            ? 1.18 * s + Math.sin(engine.elapsedSec * 2.2 + e.id) * 0.08
            : stdKind === 'torus_weaver' || stdKind === 'torus_sentinel' || stdKind === 'torus_healer'
              ? 1.22 * s + Math.sin(engine.elapsedSec * 3.4 + e.id) * 0.14
              : stdKind === 'tetra_archer' || stdKind === 'tetra_laser'
                ? 1.16 * s + Math.sin(engine.elapsedSec * 2.6 + e.id) * 0.09
                : stdKind === 'torus_disc'
                  ? 0.65 * s + Math.sin(engine.elapsedSec * 4.2 + e.id) * 0.06
                  : 1.04 * s + Math.sin(engine.elapsedSec * 2.8 + e.id) * 0.1) *
        (cSpec ? 0.55 + 0.45 * yMult : 1);

      _pos.set(e.x, yBob, e.z);
      if (stdKind === 'cube_fort') {
        const fortYaw = e.fortProducing
          ? (e.fortLockedYaw ?? e.rotY)
          : Math.atan2(engine.playerZ - e.z, engine.playerX - e.x);
        _euler.set(0, -fortYaw, 0);
      } else if (
        stdKind === 'obelisk_colossus' ||
        stdKind === 'pylon_warden' ||
        stdKind === 'pylon_tesla' ||
        stdKind === 'pylon_amplifier' ||
        stdKind === 'chrono_warden' ||
        stdKind === 'chrono_sniper' ||
        stdKind === 'chrono_lancer' ||
        stdKind === 'chrono_phantom' ||
        stdKind === 'chrono_dialist' ||
        stdKind === 'chrono_echo' ||
        stdKind === 'prism_turret' ||
        stdKind === 'chrono_sentinel' ||
        stdKind === 'octa_prism' ||
        stdKind === 'octa_summoner' ||
        stdKind === 'octa_shielder' ||
        stdKind === 'cube_artillery' ||
        stdKind === 'tetra_archer' ||
        stdKind === 'tetra_laser'
      ) {
        _euler.set(0, e.rotY, 0);
      } else if (stdKind === 'torus_healer') {
        const healSpin = 1.0 + (e.healerSpinBoost ?? 0) * 4.5;
        _euler.set(
          e.rotX * 0.8 * healSpin,
          engine.elapsedSec * (1.4 + (e.healerSpinBoost ?? 0) * 6.8) + e.id,
          e.rotZ * 0.6 * healSpin
        );
      } else if (stdKind === 'torus_weaver' || stdKind === 'torus_sentinel') {
        _euler.set(e.rotX * 1.6, e.rotY * 1.3, e.rotZ * 0.9);
      } else if (stdKind === 'torus_disc') {
        _euler.set(0.14 * Math.sin(engine.elapsedSec * 3.8 + e.id), e.rotY * 1.6, 0.14 * Math.cos(engine.elapsedSec * 3.8 + e.id));
      } else {
        _euler.set(e.rotX, e.rotY, e.rotZ);
      }
      _quat.setFromEuler(_euler);
      if (cSpec) {
        if (cSpec.isOverflowAnomaly) {
          const glitchStep = Math.floor(engine.elapsedSec * 9.0 + e.id * 1.7);
          const jitterX = 1 + (((glitchStep * 13) % 7) - 3) * 0.045;
          const jitterY = 1 + (((glitchStep * 17) % 7) - 3) * 0.045;
          _scale.set(s * cSpec.sx * jitterX, s * cSpec.sy * jitterY, s * cSpec.sz);
        } else {
          _scale.set(s * cSpec.sx, s * cSpec.sy, s * cSpec.sz);
        }
      } else {
        _scale.setScalar(s);
      }
      _mat4.compose(_pos, _quat, _scale);
      pool.main.setMatrixAt(idx, _mat4);
      if (this.smoothEnemyOutlineFactor > 0.02) {
        if (this.smoothEnemyOutlineFactor < 0.99) {
          const outMul = 0.91 + 0.09 * this.smoothEnemyOutlineFactor;
          _scale.multiplyScalar(outMul);
          _mat4.compose(_pos, _quat, _scale);
        }
        pool.outline.setMatrixAt(idx, _mat4);
      }

      const fractureRatio = Math.max(0, Math.min(1, 1 - e.hp / Math.max(1, e.maxHp)));
      this.enemyFractureAttrs[stdKind].setX(idx, fractureRatio);
      this.enemyGlitchAttrs[stdKind].setX(
        idx,
        e.modifier === 'glitch' || cSpec?.isOverflowAnomaly || (e.temporalGlitchTimer ?? 0) > 0 ? 1 : 0
      );

      if (e.flashTimer > 0) {
        if (engine.config.arenaId === 'abyss') {
          _color.setHex(0x6b7280);
        } else {
          _color.copy(TOON_FLASH);
        }
      } else if (cSpec) {
        _color.setHex(cSpec.tintHex);
      } else if (e.modifier === 'nemesis') {
        _color.setHex(0xe11d48);
      } else if (e.modifier === 'miniboss') {
        _color.setHex(0xfacc15);
      } else if (e.modifier === 'siphon') {
        _color.setHex(0x06b6d4);
      } else if (e.modifier === 'big') {
        _color.setHex(0xf59e0b);
      } else if (e.modifier === 'glitch') {
        _color.copy(TOON_SLATE);
      } else if (e.modifier === 'aegis') {
        // 4-step grayscale -> pure obsidian black armor tiers (x2, x3, x4, x5 HP)
        const tier = e.armorTier ?? 1;
        const armorHex =
          tier === 4 ? 0x09090b : tier === 3 ? 0x27272a : tier === 2 ? 0x52525b : 0x9ca3af;
        _color.setHex(armorHex);
      } else if (e.modifier === 'volatile') {
        _color.setHex(0xf43f5e);
      } else if (e.modifier === 'phase') {
        _color.setHex(0x8b5cf6);
      } else if (e.waveTintHex !== undefined) {
        _color.setHex(e.waveTintHex);
      } else if (stdKind === 'chrono_warden') {
        _color.setHex(0xd4af37);
      } else if (stdKind === 'chrono_sniper') {
        _color.setHex(0x38bdf8);
      } else if (stdKind === 'chrono_lancer') {
        _color.setHex(0xf59e0b);
      } else if (stdKind === 'chrono_phantom') {
        _color.setHex(0x60a5fa);
      } else if (stdKind === 'chrono_dialist') {
        _color.setHex(0xc084fc);
      } else if (stdKind === 'chrono_echo') {
        _color.setHex(0x2dd4bf);
      } else if (stdKind === 'torus_healer') {
        _color.setHex(0x34d399);
      } else if (stdKind === 'octa_shielder') {
        _color.setHex(0x38bdf8);
      } else if (stdKind === 'octa_summoner') {
        _color.setHex(0x10b981);
      } else if (stdKind === 'pylon_tesla') {
        _color.setHex(0xe11d48);
      } else if (stdKind === 'pylon_amplifier') {
        _color.setHex(0xf59e0b);
      } else if (stdKind === 'tetra_laser') {
        _color.setHex(0xd97706);
      } else if (stdKind === 'cube_fort') {
        _color.setHex(0x475569);
      } else if (e.isElite) {
        _color.copy(TOON_ELITE);
      } else if (stdKind === 'torus_weaver' || stdKind === 'torus_sentinel' || stdKind === 'torus_disc') {
        _color.copy(TOON_TORUS_AMETHYST);
      } else if (
        stdKind === 'cube_heavy' ||
        stdKind === 'cube_artillery' ||
        stdKind === 'dodeca_guard' ||
        stdKind === 'chrono_sentinel'
      ) {
        _color.copy(TOON_CONCRETE);
      } else if (stdKind === 'obelisk_colossus' || stdKind === 'pylon_warden' || stdKind === 'pylon_spark') {
        _color.copy(TOON_GRAPHITE);
      } else if (stdKind === 'tetra_archer' || stdKind === 'octa_prism') {
        _color.copy(TOON_ELITE);
      } else {
        _color.copy(TOON_SLATE);
      }
      if (e.flashTimer <= 0 && !e.modifier) {
        if (e.auraGiantStrength && e.auraGiantStrength > 0) {
          _color.lerp(this._atmoColorA.setHex(0xf59e0b), 0.34);
        } else if (e.auraPhaseStrength && e.auraPhaseStrength > 0) {
          _color.lerp(this._atmoColorA.setHex(0x8b5cf6), 0.32);
        }
      }
      // Pylône Avancé (pylon_amplifier) stackable visual overcharge evolution!
      if (e.flashTimer <= 0 && e.ampStacks && e.ampStacks > 0) {
        const ampT = Math.min(0.68, e.ampStacks * 0.13);
        const pulseA = 0.85 + 0.15 * Math.sin(engine.elapsedSec * 7.5 + e.id);
        _color.lerp(this._atmoColorA.setHex(e.ampStacks >= 5 ? 0xf43f5e : 0xf59e0b), ampT * pulseA);
      }
      if (e.flashTimer <= 0 && e.modifier !== 'aegis' && this.currentMapStyleId !== 'default') {
        const ms = getMapStyleDef(this.currentMapStyleId);
        if (ms.enemyTintStrength > 0) {
          const targetHex = e.isElite
            ? ms.enemyEliteHex
            : e.id % 2 === 0
              ? ms.enemyPrimaryHex
              : ms.enemySecondaryHex;
          _color.lerp(this._atmoColorA.setHex(targetHex), ms.enemyTintStrength);
        }
        // Adaptive minimum luminance contrast safeguard against active floor color
        const eLum = 0.2126 * _color.r + 0.7152 * _color.g + 0.0722 * _color.b;
        const lumDiff = Math.abs(eLum - this.activeFloorLuminance);
        if (lumDiff < 0.24) {
          if (this.activeFloorLuminance < 0.45) {
            _color.lerp(this._atmoColorA.setHex(0xfffbeb), 0.42);
          } else {
            _color.lerp(this._atmoColorA.setHex(0x18181b), 0.42);
          }
        }
      }
      pool.main.setColorAt(idx, _color);

      // Render secondary composite architectural crown for silent procedural Chimeras
      if (cSpec) {
        const cIdx = this.chimeraCrownCounts[cSpec.crownKind];
        if (cIdx < MAX_CHIMERA_CROWNS) {
          const cPool = this.chimeraCrownPools[cSpec.crownKind];
          _pos.set(e.x, yBob + cSpec.crownYOffset * s * 0.58, e.z);
          _euler.set(
            cSpec.crownKind === 'torus' ? 0.25 : 0,
            engine.elapsedSec * cSpec.spinRate + e.id,
            cSpec.crownKind === 'blades' ? 0.35 : 0
          );
          _quat.setFromEuler(_euler);
          const cs = s * cSpec.crownScale;
          _scale.setScalar(cs);
          _mat4.compose(_pos, _quat, _scale);
          cPool.main.setMatrixAt(cIdx, _mat4);
          if (this.smoothEnemyOutlineFactor > 0.02) {
            if (this.smoothEnemyOutlineFactor < 0.99) {
              _scale.multiplyScalar(0.91 + 0.09 * this.smoothEnemyOutlineFactor);
              _mat4.compose(_pos, _quat, _scale);
            }
            cPool.outline.setMatrixAt(cIdx, _mat4);
          }
          if (e.flashTimer > 0) {
            if (engine.config.arenaId === 'abyss') {
              _color.setHex(0x6b7280);
            } else {
              _color.copy(TOON_FLASH);
            }
          } else {
            _color.setHex(cSpec.tintHex).offsetHSL(0, 0.08, 0.16);
          }
          cPool.main.setColorAt(cIdx, _color);
          this.chimeraCrownCounts[cSpec.crownKind] = cIdx + 1;
        }
      }

      if (
        shadowIdx < MAX_SHADOWS &&
        (this.qualityConfig.minorContactShadows || e.isElite || Boolean(cSpec))
      ) {
        _pos.set(e.x, 0.02, e.z);
        _quat.identity();
        _scale.set(
          e.radius * 2.15 * spawnScale * (cSpec ? cSpec.sx * 0.85 : 1),
          1,
          e.radius * 2.15 * spawnScale * (cSpec ? cSpec.sz * 0.85 : 1)
        );
        _mat4.compose(_pos, _quat, _scale);
        this.shadowPool.setMatrixAt(shadowIdx++, _mat4);
      }
    }

    if (!activeBossVisible) {
      this.bossFractureUniform.value = 0;
      this.bossGlitchUniform.value = 0;
    }

    const drawEnemyOutlines = this.smoothEnemyOutlineFactor > 0.02;
    for (let k = 0; k < STANDARD_ENEMY_KINDS.length; k++) {
      const kind = STANDARD_ENEMY_KINDS[k];
      const cnt = counts[kind];
      const ePool = this.enemyPools[kind];
      this.syncInstancedMesh(ePool.main, cnt, true);
      this.syncInstancedMesh(ePool.outline, drawEnemyOutlines ? cnt : 0, false);
      if (cnt > 0) {
        const fracAttr = this.enemyFractureAttrs[kind];
        fracAttr.clearUpdateRanges();
        fracAttr.addUpdateRange(0, cnt);
        fracAttr.needsUpdate = true;
        const glitchAttr = this.enemyGlitchAttrs[kind];
        glitchAttr.clearUpdateRanges();
        glitchAttr.addUpdateRange(0, cnt);
        glitchAttr.needsUpdate = true;
      }
    }
    for (let c = 0; c < CHIMERA_CROWN_KINDS.length; c++) {
      const ck = CHIMERA_CROWN_KINDS[c];
      const cPool = this.chimeraCrownPools[ck];
      const cCnt = this.chimeraCrownCounts[ck];
      this.syncInstancedMesh(cPool.main, cCnt, true);
      this.syncInstancedMesh(cPool.outline, drawEnemyOutlines ? cCnt : 0, false);
    }

    const orbits = engine.getOrbitVisuals();
    // Late-run clutter mitigation: gently dim player orbits when weapon stack grows dense so hostile projectiles stay dominant
    let activeWpnCount = 0;
    for (const wk in engine.weaponRanks) {
      if ((engine.weaponRanks as Record<string, number>)[wk] > 0) activeWpnCount++;
    }
    const wantOrbitDim = activeWpnCount >= 5 || engine.elapsedSec >= 180;
    if (wantOrbitDim !== this.orbitDimActive) {
      this.orbitDimActive = wantOrbitDim;
      this.playerOrbitMat.transparent = wantOrbitDim;
      this.playerOrbitMat.opacity = wantOrbitDim ? 0.62 : 1.0;
      this.playerOrbitMat.needsUpdate = true;
    }
    let orbCount = Math.min(MAX_ORBITS, orbits.length);
    for (let i = 0; i < orbCount; i++) {
      const o = orbits[i];
      const bobY = Math.sin(engine.elapsedSec * 2.6 + i * 1.35) * 0.12;
      _pos.set(o.x, Math.max(1.22, 0.56 * o.scale + 0.24) + bobY, o.z);
      _euler.set(
        0.34 + Math.sin(engine.elapsedSec * 1.9 + i) * 0.24,
        -o.angle + Math.PI * 0.5,
        engine.elapsedSec * 1.35 + i * 0.8
      );
      _quat.setFromEuler(_euler);
      _scale.setScalar(o.scale);
      _mat4.compose(_pos, _quat, _scale);
      this.orbitPool.main.setMatrixAt(i, _mat4);
      this.orbitPool.outline.setMatrixAt(i, _mat4);
    }
    // Also display Co-op allies' continuous orbiting satellites scaled by their synced orbitRank
    const coopForOrbits = engine.getRemotePlayers();
    for (let r = 0; r < coopForOrbits.length && orbCount < MAX_ORBITS; r++) {
      const rp = coopForOrbits[r];
      if (!rp.connected || rp.status === 'ghost' || rp.orbitRank <= 0) continue;
      if (!this.isWorldVisible(rp.renderX, rp.renderZ, 7.5, 3.5)) continue;
      const satCount = Math.min(4, 1 + Math.floor(rp.orbitRank / 3));
      const satR = (2.6 + Math.min(1.4, rp.orbitRank * 0.1)) * 1.25;
      const satScale = (0.72 + Math.min(0.42, rp.orbitRank * 0.03)) * 1.33;
      for (let s = 0; s < satCount && orbCount < MAX_ORBITS; s++) {
        const ang = engine.elapsedSec * (2.02 * 0.67) + rp.slot * 0.8 + (s / satCount) * Math.PI * 2;
        _pos.set(rp.renderX + Math.cos(ang) * satR, 1.24, rp.renderZ + Math.sin(ang) * satR);
        _euler.set(0.34, -ang + Math.PI * 0.5, engine.elapsedSec * 1.35 + s);
        _quat.setFromEuler(_euler);
        _scale.setScalar(satScale);
        _mat4.compose(_pos, _quat, _scale);
        this.orbitPool.main.setMatrixAt(orbCount, _mat4);
        this.orbitPool.outline.setMatrixAt(orbCount, _mat4);
        orbCount++;
      }
    }
    this.syncPoolCounts(this.orbitPool, orbCount);

    const familiars = engine.getFamiliarVisuals();
    const famCount = Math.min(MAX_FAMILIARS, familiars.length);
    for (let i = 0; i < famCount; i++) {
      const f = familiars[i];
      _pos.set(f.x, f.y, f.z);
      _euler.set(0.28, -f.angle + engine.elapsedSec * 2.1, 0);
      _quat.setFromEuler(_euler);
      _scale.setScalar(f.scale);
      _mat4.compose(_pos, _quat, _scale);
      this.familiarPool.main.setMatrixAt(i, _mat4);
      this.familiarPool.outline.setMatrixAt(i, _mat4);
    }
    this.syncPoolCounts(this.familiarPool, famCount);

    // 1. Foucault Pendulum — Chained 3D Diamond Mega-Structure sweeping from off-screen to off-screen with a finer forged chain
    const pendulums = engine.getPendulumVisuals();
    let pendBobIdx = 0;
    let pendChainIdx = 0;
    for (let i = 0; i < pendulums.length; i++) {
      const p = pendulums[i];
      if (pendBobIdx < MAX_PENDULUMS && this.isWorldVisible(p.bobX, p.bobZ, 30.0 + p.bobScale * 3.0, 48.0)) {
        // Vector from diamond center up to the high off-screen anchor so the 3D diamond aligns cleanly with its taut chain
        const toAncX = p.anchorX - p.bobX;
        const toAncY = p.anchorY - p.bobY;
        const toAncZ = p.anchorZ - p.bobZ;
        const totalLen = Math.hypot(toAncX, toAncY, toAncZ) || 1;
        _dir.set(toAncX / totalLen, toAncY / totalLen, toAncZ / totalLen);

        // Orient 3D diamond along chain axis + slow axial spin
        _quat.setFromUnitVectors(_up, _dir);
        _quatSpin.setFromAxisAngle(_up, engine.elapsedSec * 1.45 + i * 1.1);
        _quat.multiply(_quatSpin);
        _pos.set(p.bobX, p.bobY, p.bobZ);
        // Monumental ~2x wider diamond stone horizontally for unmistakable sweeping presence
        _scale.set(p.bobScale * 1.9, p.bobScale * 1.08, p.bobScale * 1.9);
        _mat4.compose(_pos, _quat, _scale);
        this.pendulumBobPool.main.setMatrixAt(pendBobIdx, _mat4);
        this.pendulumBobPool.outline.setMatrixAt(pendBobIdx, _mat4);
        pendBobIdx++;

        // Forged 2x larger interlocking 3D chain links climbing seamlessly well past the top edge of the screen
        const startDist = p.bobScale * 1.54;
        const linkScale = 0.72 + Math.min(0.62, p.bobScale * 0.24);
        const linkStep = Math.max(0.95, 1.34 * linkScale);
        const usableLen = Math.max(0, totalLen - startDist);
        const linkCount = Math.min(290, Math.ceil(usableLen / linkStep));
        for (let k = 0; k < linkCount && pendChainIdx < MAX_PENDULUM_CHAIN_LINKS; k++) {
          const dAlong = startDist + (k + 0.5) * linkStep;
          _pos.set(
            p.bobX + _dir.x * dAlong,
            p.bobY + _dir.y * dAlong,
            p.bobZ + _dir.z * dAlong
          );
          _quat.setFromUnitVectors(_up, _dir);
          _quatSpin.setFromAxisAngle(_up, (k & 1) === 0 ? 0 : Math.PI * 0.5);
          _quat.multiply(_quatSpin);
          _scale.setScalar(linkScale);
          _mat4.compose(_pos, _quat, _scale);
          this.pendulumChainPool.main.setMatrixAt(pendChainIdx, _mat4);
          this.pendulumChainPool.outline.setMatrixAt(pendChainIdx, _mat4);
          pendChainIdx++;
        }

        // Articulated secondary diamond for Chaotic Double Pendulum / Whip Counterweight
        if (p.hasSubBob && pendBobIdx < MAX_PENDULUMS) {
          const sdx = p.bobX - p.subBobX;
          const sdy = p.bobY - p.subBobY;
          const sdz = p.bobZ - p.subBobZ;
          const sLen = Math.hypot(sdx, sdy, sdz) || 1;
          _dir.set(sdx / sLen, sdy / sLen, sdz / sLen);

          _pos.set(p.subBobX, p.subBobY, p.subBobZ);
          _quat.setFromUnitVectors(_up, _dir);
          _quatSpin.setFromAxisAngle(_up, -engine.elapsedSec * 3.4);
          _quat.multiply(_quatSpin);
          _scale.set(p.bobScale * 1.15, p.bobScale * 0.72, p.bobScale * 1.15);
          _mat4.compose(_pos, _quat, _scale);
          this.pendulumBobPool.main.setMatrixAt(pendBobIdx, _mat4);
          this.pendulumBobPool.outline.setMatrixAt(pendBobIdx, _mat4);
          pendBobIdx++;

          const subLinkScale = linkScale * 0.78;
          const subStep = Math.max(0.32, 0.38 * subLinkScale);
          const subLinks = Math.min(12, Math.floor(sLen / subStep));
          for (let k = 0; k < subLinks && pendChainIdx < MAX_PENDULUM_CHAIN_LINKS; k++) {
            const dAlong = (k + 0.5) * subStep;
            _pos.set(
              p.subBobX + _dir.x * dAlong,
              p.subBobY + _dir.y * dAlong,
              p.subBobZ + _dir.z * dAlong
            );
            _quat.setFromUnitVectors(_up, _dir);
            _quatSpin.setFromAxisAngle(_up, (k & 1) === 0 ? 0 : Math.PI * 0.5);
            _quat.multiply(_quatSpin);
            _scale.setScalar(subLinkScale);
            _mat4.compose(_pos, _quat, _scale);
            this.pendulumChainPool.main.setMatrixAt(pendChainIdx, _mat4);
            this.pendulumChainPool.outline.setMatrixAt(pendChainIdx, _mat4);
            pendChainIdx++;
          }
        }
      }
    }
    // Remote Co-op Allies' continuous Pendulums (synced via pendulumRank)
    const coopRemotesForWeapons = engine.getRemotePlayers();
    for (let r = 0; r < coopRemotesForWeapons.length && pendBobIdx < MAX_PENDULUMS; r++) {
      const rp = coopRemotesForWeapons[r];
      const pRank = rp.pendulumRank ?? 0;
      if (!rp.connected || rp.status === 'ghost' || pRank <= 0) continue;
      if (!this.isWorldVisible(rp.renderX, rp.renderZ, 11.5, 4.0)) continue;
      const bobCount = pRank >= 5 ? 2 : 1;
      const armLen = Math.min(8.4, 4.4 + pRank * 0.42);
      const bobScale = 0.72 + Math.min(0.45, pRank * 0.06);
      const linkScale = 0.76;
      const linkStep = Math.max(0.32, 0.4 * linkScale);
      for (let b = 0; b < bobCount && pendBobIdx < MAX_PENDULUMS; b++) {
        const ang = engine.elapsedSec * (2.35 + pRank * 0.14) + rp.slot * 1.7 + b * Math.PI;
        const bx = rp.renderX + Math.cos(ang) * armLen;
        const bz = rp.renderZ + Math.sin(ang) * armLen;
        const by = 0.92 + Math.sin(engine.elapsedSec * 4.2 + b) * 0.12;
        const adx = rp.renderX - bx;
        const ady = 1.35 - by;
        const adz = rp.renderZ - bz;
        const aLen = Math.hypot(adx, ady, adz) || 1;
        _dir.set(adx / aLen, ady / aLen, adz / aLen);
        _pos.set(bx, by, bz);
        _quat.setFromUnitVectors(_up, _dir);
        _quatSpin.setFromAxisAngle(_up, engine.elapsedSec * 2.8 + b);
        _quat.multiply(_quatSpin);
        _scale.set(bobScale * 1.15, bobScale * 0.74, bobScale * 1.15);
        _mat4.compose(_pos, _quat, _scale);
        this.pendulumBobPool.main.setMatrixAt(pendBobIdx, _mat4);
        this.pendulumBobPool.outline.setMatrixAt(pendBobIdx, _mat4);
        pendBobIdx++;

        const startDist = bobScale * 0.52;
        const usableLen = Math.max(0.4, aLen - startDist - 0.65);
        const linkCount = Math.min(26, Math.ceil(usableLen / linkStep));
        for (let k = 0; k < linkCount && pendChainIdx < MAX_PENDULUM_CHAIN_LINKS; k++) {
          const dAlong = startDist + (k + 0.5) * linkStep;
          _pos.set(bx + _dir.x * dAlong, by + _dir.y * dAlong, bz + _dir.z * dAlong);
          _quat.setFromUnitVectors(_up, _dir);
          _quatSpin.setFromAxisAngle(_up, (k & 1) === 0 ? 0 : Math.PI * 0.5);
          _quat.multiply(_quatSpin);
          _scale.setScalar(linkScale);
          _mat4.compose(_pos, _quat, _scale);
          this.pendulumChainPool.main.setMatrixAt(pendChainIdx, _mat4);
          this.pendulumChainPool.outline.setMatrixAt(pendChainIdx, _mat4);
          pendChainIdx++;
        }
      }
    }
    this.syncPoolCounts(this.pendulumBobPool, pendBobIdx);
    this.syncPoolCounts(this.pendulumChainPool, pendChainIdx);

    // 2. Minkowski Mirror — Colorful Fractal-Diffraction Autonomous Doubles (no circular ground base!)
    const minkowskis = engine.getMinkowskiVisuals();
    let minkIdx = 0;
    for (let i = 0; i < minkowskis.length && minkIdx < MAX_MINKOWSKI; i++) {
      const m = minkowskis[i];
      if (!this.isWorldVisible(m.x, m.z, 2.5, 3.0)) continue;
      const hoverY = 1.15 + Math.abs(Math.sin(m.rollPhase * 2.0)) * 0.22;
      const flashScale = 1.0 + m.pulseFlash * 0.2 + (m.converging ? 0.14 : 0);
      _pos.set(m.x, hoverY, m.z);
      // Roll smoothly along heading
      _euler.set(m.rollPhase * 0.85, -m.heading, Math.sin(m.rollPhase * 0.65 + i) * 0.35);
      _quat.setFromEuler(_euler);
      _scale.setScalar(m.scale * flashScale);
      _mat4.compose(_pos, _quat, _scale);
      this.minkowskiOuterPool.setMatrixAt(minkIdx, _mat4);
      // Pack per-clone shader attributes: R = hpRatio, G = pulseFlash/taunt, B = unique diffraction phase
      _color.setRGB(
        Math.max(0.15, Math.min(1.0, m.hpRatio)),
        Math.min(1.0, m.pulseFlash + m.tauntPulse * 0.45 + (m.converging ? 0.35 : 0)),
        (i * 0.27) % 1.0
      );
      this.minkowskiOuterPool.setColorAt(minkIdx, _color);

      // Inner 4D hypercube wireframe shimmering with colorful spectral diffraction hue
      _euler.set(
        -m.rollPhase * 1.4 + i,
        m.heading - engine.elapsedSec * 2.2,
        m.rollPhase * 1.05
      );
      _quat.setFromEuler(_euler);
      _scale.setScalar(m.scale * (0.94 + m.pulseFlash * 0.24));
      _mat4.compose(_pos, _quat, _scale);
      this.minkowskiInnerPool.setMatrixAt(minkIdx, _mat4);
      const specHue = (engine.elapsedSec * 0.26 + i * 0.19) % 1.0;
      _color.setHSL(specHue, 0.92, 0.64 + m.pulseFlash * 0.2);
      this.minkowskiInnerPool.setColorAt(minkIdx, _color);
      minkIdx++;
    }
    // Remote Co-op Allies' continuous Minkowski Mirrors (synced via minkowskiRank)
    for (let r = 0; r < coopRemotesForWeapons.length && minkIdx < MAX_MINKOWSKI; r++) {
      const rp = coopRemotesForWeapons[r];
      const mRank = rp.minkowskiRank ?? 0;
      if (!rp.connected || rp.status === 'ghost' || mRank <= 0) continue;
      if (!this.isWorldVisible(rp.renderX, rp.renderZ, 8.5, 3.0)) continue;
      const cloneCount = mRank >= 5 ? 2 : 1;
      const orbitR = 3.2 + Math.min(2.4, mRank * 0.28);
      const scale = 0.72 + Math.min(0.28, mRank * 0.04);
      for (let c = 0; c < cloneCount && minkIdx < MAX_MINKOWSKI; c++) {
        const ang = engine.elapsedSec * 1.45 + rp.slot * 1.3 + c * Math.PI;
        const mx = rp.renderX + Math.cos(ang) * orbitR;
        const mz = rp.renderZ + Math.sin(ang) * orbitR;
        const roll = engine.elapsedSec * 2.2 + c * 1.7;
        const hoverY = 1.15 + Math.abs(Math.sin(roll * 2.0)) * 0.22;
        _pos.set(mx, hoverY, mz);
        _euler.set(roll * 0.85, -(ang + Math.PI * 0.5), Math.sin(roll * 0.65 + c) * 0.35);
        _quat.setFromEuler(_euler);
        _scale.setScalar(scale);
        _mat4.compose(_pos, _quat, _scale);
        this.minkowskiOuterPool.setMatrixAt(minkIdx, _mat4);
        _color.setRGB(1.0, 0.25, ((rp.slot + c) * 0.27) % 1.0);
        this.minkowskiOuterPool.setColorAt(minkIdx, _color);

        _euler.set(-roll * 1.4 + c, ang - engine.elapsedSec * 2.2, roll * 1.05);
        _quat.setFromEuler(_euler);
        _scale.setScalar(scale * 0.94);
        _mat4.compose(_pos, _quat, _scale);
        this.minkowskiInnerPool.setMatrixAt(minkIdx, _mat4);
        _color.setHSL((engine.elapsedSec * 0.26 + (rp.slot + c) * 0.19) % 1.0, 0.92, 0.64);
        this.minkowskiInnerPool.setColorAt(minkIdx, _color);
        minkIdx++;
      }
    }
    this.syncInstancedMesh(this.minkowskiOuterPool, minkIdx, true);
    this.syncInstancedMesh(this.minkowskiInnerPool, minkIdx, true);
    this.syncInstancedMesh(this.minkowskiRingPool, 0, false);

    // 3. Fractal Diapason resonant enemy halos & floating tuning prisms (synced with tightened frequency radius)
    let resIdx = 0;
    for (let i = 0; i < engine.enemies.length && resIdx < MAX_RESONANCE; i++) {
      const e = engine.enemies[i];
      if (!e.resonanceTimer || e.resonanceTimer <= 0) continue;
      if (!this.isWorldVisible(e.x, e.z, e.radius + 2.4, e.radius * 3.0 + 2.0)) continue;
      const stacks = Math.min(5, e.resonanceStacks ?? 0);
      const lifeRatio = Math.max(0, Math.min(1, e.resonanceTimer / Math.max(0.1, e.resonanceMaxTimer ?? 3.8)));
      const haloR = (e.radius * 1.48 + 0.68 + stacks * 0.18) * (0.94 + Math.sin(engine.elapsedSec * 9.0 + e.id) * 0.08);
      _pos.set(e.x, 0.11, e.z);
      _quat.identity();
      _scale.set(haloR, 1, haloR);
      _mat4.compose(_pos, _quat, _scale);
      this.resonanceHaloPool.setMatrixAt(resIdx, _mat4);
      _color.setRGB(stacks / 5, lifeRatio, 1.0);
      this.resonanceHaloPool.setColorAt(resIdx, _color);

      const prismY = e.radius * 1.95 + 1.15 + Math.sin(engine.elapsedSec * 6.5 + e.id) * 0.18;
      _pos.set(e.x, prismY, e.z);
      _euler.set(0, engine.elapsedSec * 4.2 + e.id, 0);
      _quat.setFromEuler(_euler);
      _scale.setScalar(0.85 + stacks * 0.1);
      _mat4.compose(_pos, _quat, _scale);
      this.resonancePrismPool.main.setMatrixAt(resIdx, _mat4);
      this.resonancePrismPool.outline.setMatrixAt(resIdx, _mat4);
      resIdx++;
    }
    this.syncInstancedMesh(this.resonanceHaloPool, resIdx, true);
    this.syncPoolCounts(this.resonancePrismPool, resIdx);

    let mortarDropCount = 0;
    let lanceIdx = 0;
    let lanceTrailIdx = 0;
    let cubeIdx = 0;
    let cubeTrailIdx = 0;
    let scytheIdx = 0;
    let scytheGhostIdx = 0;
    let scytheSlashIdx = 0;
    let discIdx = 0;
    let mortarIdx = 0;
    let enemyOrbIdx = 0;
    let enemyProjTrailIdx = 0;
    let enemyLobIdx = 0;
    let enemyArrowIdx = 0;
    let famBoltIdx = 0;
    this.focusVisuals?.update(engine, this.tesseractPhase, this.smoothTesseractHeading);
    this.solarBeamVisuals?.update(engine.solarBeam, engine.elapsedSec);
    this.kaleideodVisuals?.update(engine.kaleideod, engine.elapsedSec, engine.weaponUltimates.kaleideod === 'kaleideod_ult_cathedral');
    this.barrier3dVisuals?.update(engine.barrier3d, engine.elapsedSec);
    let starBoomerangIdx = 0;
    let starMeteorFireIdx = 0;
    let tesseractMineIdx = 0;
    let flareIdx = 0;
    this.starMeteorFireMat.uniforms.uTime.value = engine.elapsedSec;
    for (let i = 0; i < engine.projectiles.length; i++) {
      const p = engine.projectiles[i];
      if (p.kind === 'lance' && lanceIdx < MAX_LANCES) {
        if (!this.isWorldVisible(p.x, p.z, p.radius + 3.5, 2.0)) continue;
        const age = Math.max(0, p.maxLife - p.life);
        const emerge = easeOutBack(age / 0.18);
        const yaw = Math.atan2(p.vx, p.vz);
        const wScale = 0.92 * (p.scaleX ?? 1) * emerge;
        const lScale = 0.92 * (p.scaleZ ?? 1) * emerge;
        _pos.set(p.x, p.y, p.z);
        _euler.set(0, yaw, 0);
        _quat.setFromEuler(_euler);
        _scale.set(wScale, wScale, lScale);
        _mat4.compose(_pos, _quat, _scale);
        this.lancePool.main.setMatrixAt(lanceIdx, _mat4);
        this.lancePool.outline.setMatrixAt(lanceIdx, _mat4);
        lanceIdx++;

        // Discreet translucent energy trail scaled to Pointe's width & length
        if (lanceTrailIdx < MAX_LANCE_TRAILS) {
          const spd = Math.hypot(p.vx, p.vz) || 1;
          const nx = p.vx / spd;
          const nz = p.vz / spd;
          const trailLen = 1.95 * lScale;
          _pos.set(
            p.x - nx * (trailLen * 0.5 + 0.35 * lScale),
            p.y,
            p.z - nz * (trailLen * 0.5 + 0.35 * lScale)
          );
          _euler.set(0, yaw, 0);
          _quat.setFromEuler(_euler);
          _scale.set(0.36 * wScale, 1, trailLen);
          _mat4.compose(_pos, _quat, _scale);
          this.lanceTrailPool.setMatrixAt(lanceTrailIdx++, _mat4);
        }
      } else if (p.kind === 'cube_shard' && cubeIdx < MAX_CUBES) {
        if (!this.isWorldVisible(p.x, p.z, p.radius + 1.5, 2.0)) continue;
        const age = Math.max(0, p.maxLife - p.life);
        const emerge = easeOutBack(age / 0.12);
        const cScale = Math.max(0.55, p.radius * 2.25) * emerge;
        _pos.set(p.x, p.y, p.z);
        _euler.set(age * 6.5 + (p.id % 5) * 0.4, p.spin + age * 8.2, age * 5.1);
        _quat.setFromEuler(_euler);
        _scale.setScalar(cScale);
        _mat4.compose(_pos, _quat, _scale);
        this.cubePool.main.setMatrixAt(cubeIdx, _mat4);
        this.cubePool.outline.setMatrixAt(cubeIdx, _mat4);
        cubeIdx++;

        // Intense prismatic & ink-framed crystalline wake behind each volley cube
        if (cubeTrailIdx < MAX_CUBES) {
          const spd = Math.hypot(p.vx, p.vz) || 1;
          const nx = p.vx / spd;
          const nz = p.vz / spd;
          const yaw = Math.atan2(p.vx, p.vz);
          const traveled = spd * age;
          const lifeFade = p.life < 0.14 ? Math.max(0, p.life / 0.14) : 1.0;
          const trailLen = Math.min(3.65 * cScale, Math.max(0.55 * cScale, traveled * 0.95)) * lifeFade;
          const trailWidth = 0.72 * cScale * (0.6 + 0.4 * lifeFade);
          _pos.set(
            p.x - nx * (trailLen * 0.5 + 0.12 * cScale),
            p.y,
            p.z - nz * (trailLen * 0.5 + 0.12 * cScale)
          );
          _euler.set(0, yaw, 0);
          _quat.setFromEuler(_euler);
          _scale.set(trailWidth, 1, trailLen);
          _mat4.compose(_pos, _quat, _scale);
          this.cubeTrailPool.setMatrixAt(cubeTrailIdx++, _mat4);
        }
      } else if (p.kind === 'scythe_wave') {
        if (!this.isWorldVisible(p.x, p.z, p.radius + 3.2, 2.2)) continue;
        const age = Math.max(0, p.maxLife - p.life);
        const sweepDir = p.spikeSweepDir ?? ((p.id & 1) === 0 ? 1 : -1);
        const sScale = Math.max(0.92, p.radius * 0.92);
        const fadeOutT = Math.max(0, Math.min(1, p.life / 0.16));

        // Quick emergence zap/flash on spawn (< 0.12s)
        if (age < 0.12 && flareIdx < MAX_FLARES) {
          _pos.set(p.x, p.y + 0.1, p.z);
          _quat.identity();
          _scale.setScalar(1.6 * (1.0 - age / 0.12));
          _mat4.compose(_pos, _quat, _scale);
          this.beamFlarePool.setMatrixAt(flareIdx, _mat4);
          _color.setRGB(0.75, 0.95, 1.0);
          this.beamFlarePool.setColorAt(flareIdx++, _color);
        }

        // Diamond spike scale: extends quickly along length (Z) during 0.16s wind-up, grows with upgrades
        const extFactor = p.spikePhase === 'extend' ? Math.min(1.0, 0.4 + (age / 0.16) * 0.6) : 1.0;
        const sx = sScale * extFactor;
        const sy = (0.76 + 0.24 * Math.min(1.85, sScale / 2.1)) * (0.92 + 0.08 * extFactor) * fadeOutT;
        const sz = getAegisLengthScale(p.radius, p.spikeLength ?? 3, extFactor);

        _pos.set(p.x, p.y, p.z);
        _euler.set(0, Math.PI/2 - p.spin, 0);
        _quat.setFromEuler(_euler);
        _scale.set(sx, sy, sz);
        _mat4.compose(_pos, _quat, _scale);

        if (fadeOutT > 0.35 && scytheIdx < MAX_SCYTHES) {
          this.scythePool.main.setMatrixAt(scytheIdx, _mat4);
          this.scythePool.outline.setMatrixAt(scytheIdx, _mat4);
          scytheIdx++;
        } else if (scytheGhostIdx < MAX_SCYTHE_GHOSTS) {
          this.scytheGhostPool.setMatrixAt(scytheGhostIdx, _mat4);
          _color.setRGB(fadeOutT * 0.88, 1.0, 1.0);
          this.scytheGhostPool.setColorAt(scytheGhostIdx++, _color);
        }

        // Luminous energy trail history trailing behind the 90° sweep
        if (p.trailHistory && p.trailHistory.length > 0) {
          const histLen = p.trailHistory.length;
          const yawBase = p.baseAngle ?? p.spin;
          const radius = p.spikeDist ?? 0;
          for (let h = 1; h < histLen && scytheGhostIdx < MAX_SCYTHE_GHOSTS; h++) {
            const snap = p.trailHistory[h];
            const recency = 1 - h / histLen;
            const ghostAlpha = recency * 0.24 * fadeOutT;
            if (ghostAlpha < 0.02) continue;
            const yaw = yawBase + snap.yaw;
            if (Math.abs(yaw - p.spin) < 0.04) continue;
            _pos.set(p.x + radius*(Math.cos(yaw)-Math.cos(p.spin)), p.y, p.z + radius*(Math.sin(yaw)-Math.sin(p.spin)));
            _euler.set(0, Math.PI/2 - yaw, 0);
            _quat.setFromEuler(_euler);
            const ghostShrink = 0.88 + recency * 0.12;
            _scale.set(sx * ghostShrink, sy * ghostShrink, sz * ghostShrink);
            _mat4.compose(_pos, _quat, _scale);
            this.scytheGhostPool.setMatrixAt(scytheGhostIdx, _mat4);
            _color.setRGB(ghostAlpha, recency, 1.0);
            this.scytheGhostPool.setColorAt(scytheGhostIdx++, _color);
          }
        }

        // Sweeping slash arc light curtain flaring during the 0.25s slash
        if (p.spikePhase === 'slash' && scytheSlashIdx < MAX_SCYTHES) {
          const slashProg = Math.min(1, (age - (sweepDir < 0 ? 0.41 : 0.16)) / (p.variant === 'scythe_whirl' ? 0.4 : 0.25));
          _pos.set(p.x, p.y + 0.04, p.z);
          _euler.set(0, Math.PI/2 - p.spin, 0);
          _quat.setFromEuler(_euler);
          const slashScale =
            Math.max(1.25, p.radius * (p.variant === 'scythe_whirl' ? 1.54 : 1.35)) *
            (0.85 + slashProg * 0.35);
          _scale.set(slashScale, 1, slashScale);
          _mat4.compose(_pos, _quat, _scale);
          this.scytheSlashPool.setMatrixAt(scytheSlashIdx, _mat4);
          _color.setRGB(slashProg, sweepDir > 0 ? 1.0 : 0.0, p.isAwakened ? 1.15 : 1.0);
          this.scytheSlashPool.setColorAt(scytheSlashIdx++, _color);
        }
      } else if (p.kind === 'familiar_bolt' && famBoltIdx < MAX_FAMILIAR_BOLTS) {
        if (!this.isWorldVisible(p.x, p.z, p.radius + 3.0, 2.2)) continue;
        const yaw = Math.atan2(p.vx, p.vz);
        const famScale = (p.visualScale ?? (p.isAwakened ? 0.72 : 0.58)) * 0.88;
        _pos.set(p.x, p.y, p.z);
        _euler.set(0, yaw, 0);
        _quat.setFromEuler(_euler);
        _scale.setScalar(famScale);
        _mat4.compose(_pos, _quat, _scale);
        this.familiarBoltPool.main.setMatrixAt(famBoltIdx, _mat4);
        this.familiarBoltPool.outline.setMatrixAt(famBoltIdx, _mat4);
        famBoltIdx++;

        if (lanceTrailIdx < MAX_LANCE_TRAILS) {
          const spd = Math.hypot(p.vx, p.vz) || 1;
          const nx = p.vx / spd;
          const nz = p.vz / spd;
          const trailLen = 1.65 * famScale;
          _pos.set(
            p.x - nx * (trailLen * 0.5 + 0.28 * famScale),
            p.y,
            p.z - nz * (trailLen * 0.5 + 0.28 * famScale)
          );
          _euler.set(0, yaw, 0);
          _quat.setFromEuler(_euler);
          _scale.set(0.3 * famScale, 1, trailLen);
          _mat4.compose(_pos, _quat, _scale);
          this.lanceTrailPool.setMatrixAt(lanceTrailIdx++, _mat4);
        }
      } else if (p.kind === 'disc' && discIdx < MAX_DISCS) {
        if (!this.isWorldVisible(p.x, p.z, p.radius + 1.0, 1.5)) continue;
        // Elastic emergence from Tesseract center (0 -> 1 in 0.35s with subtle overshoot bounce)
        const age = Math.max(0, p.maxLife - p.life);
        const emerge = age < 0.35 ? easeOutBack(age / 0.35) : 1.0;
        _pos.set(p.x, p.y, p.z);
        _euler.set(0, p.spin, 0);
        _quat.setFromEuler(_euler);
        const discScale = (p.isMini ? 0.62 : p.isAwakened ? 1.28 : 0.95) * (p.visualScale ?? 1) * emerge;
        _scale.setScalar(discScale);
        _mat4.compose(_pos, _quat, _scale);
        this.discPool.main.setMatrixAt(discIdx, _mat4);
        this.discPool.outline.setMatrixAt(discIdx, _mat4);
        discIdx++;
      } else if (p.kind === 'mortar_shell' && mortarIdx < MAX_MORTARS) {
        const tx = p.targetX ?? p.x;
        const tz = p.targetZ ?? p.z;
        const shellScale = 2.8 *
          (p.visualScale ?? (p.variant === 'mortar_titan' ? 1.52 : p.isAwakened ? 1.12 : 1.0));
        const shellVis = this.isWorldVisible(
          p.x,
          p.z,
          Math.max(2.5, 1.8 * shellScale),
          p.y + 3.0 * shellScale,
          Math.max(0, p.y - 2.0)
        );
        const targetVis = this.isWorldVisible(tx, tz, p.radius + 1.0, 1.0);
        if (shellVis) {
          _pos.set(p.x, p.y + 1.15 * shellScale, p.z);
          _euler.set(0, p.variant === 'mortar_citadel' ? p.spin : p.spin * 0.18, 0);
          _quat.setFromEuler(_euler);
          _scale.setScalar(shellScale);
          _mat4.compose(_pos, _quat, _scale);
          this.mortarPool.main.setMatrixAt(mortarIdx, _mat4);
          this.mortarPool.outline.setMatrixAt(mortarIdx, _mat4);
          mortarIdx++;
        }
        if (targetVis) {
          // Record falling drop shadow indicator for the exact ground landing zone (0.8s fall)
          const fallProg = Math.max(0, Math.min(1, 1 - (p.y - 0.45) / 24.0));
          let ds = this._mortarDropShadows[mortarDropCount];
          if (!ds) {
            ds = { x: tx, z: tz, radius: p.radius, prog: fallProg };
            this._mortarDropShadows[mortarDropCount] = ds;
          } else {
            ds.x = tx;
            ds.z = tz;
            ds.radius = p.radius;
            ds.prog = fallProg;
          }
          mortarDropCount++;
        }
      } else if (p.kind === 'enemy_orb' && enemyOrbIdx < MAX_ENEMY_ORBS) {
        if (!this.isWorldVisible(p.x, p.z, p.radius + 1.4, 2.2)) continue;
        const projHex = p.visualColorHex ?? 0x38bdf8;
        const pSpd = Math.hypot(p.vx, p.vz);
        const orbYaw = pSpd > 0.05 ? Math.atan2(p.vx, p.vz) : p.spin;
        const orbS = Math.max(0.9, p.radius * 1.72);
        _pos.set(p.x, p.y, p.z);
        _euler.set(0, orbYaw, p.spin * 1.45);
        _quat.setFromEuler(_euler);
        _scale.setScalar(orbS);
        _mat4.compose(_pos, _quat, _scale);
        this.enemyOrbPool.main.setMatrixAt(enemyOrbIdx, _mat4);
        _color.setHex(projHex);
        this.enemyOrbPool.main.setColorAt(enemyOrbIdx, _color);
        this.enemyOrbPool.outline.setMatrixAt(enemyOrbIdx, _mat4);

        // Counter-rotating luminous inner crystal core inside the open cage
        _euler.set(0, orbYaw, -p.spin * 2.6);
        _quat.setFromEuler(_euler);
        _scale.setScalar(orbS * (0.94 + 0.14 * Math.sin(p.spin * 4.0)));
        _mat4.compose(_pos, _quat, _scale);
        this.enemyOrbCorePool.setMatrixAt(enemyOrbIdx, _mat4);
        _color.lerp(RELIC_WHITE, 0.62);
        this.enemyOrbCorePool.setColorAt(enemyOrbIdx, _color);
        enemyOrbIdx++;

        // Single sleek tapered geometric wake feathered cleanly behind the dart
        if (pSpd > 0.2 && enemyProjTrailIdx < MAX_ENEMY_PROJ_TRAILS) {
          const dirX = p.vx / pSpd;
          const dirZ = p.vz / pSpd;
          _pos.set(p.x - dirX * orbS * 0.88, p.y, p.z - dirZ * orbS * 0.88);
          _euler.set(0, orbYaw, 0);
          _quat.setFromEuler(_euler);
          _scale.set(orbS * 0.84, orbS * 0.5, orbS * 1.85);
          _mat4.compose(_pos, _quat, _scale);
          this.enemyProjTrailPool.setMatrixAt(enemyProjTrailIdx, _mat4);
          _color.setHex(projHex);
          this.enemyProjTrailPool.setColorAt(enemyProjTrailIdx++, _color);
        }
      } else if (p.kind === 'enemy_lob' && enemyLobIdx < MAX_ENEMY_LOBS) {
        const lVis = this.isWorldVisible(p.x, p.z, 2.2, p.y + 3.0, Math.max(0, p.y - 2.0));
        if (lVis) {
          _pos.set(p.x, p.y, p.z);
          _euler.set(p.spin * 0.7, p.spin * 1.1, p.spin * 0.5);
          _quat.setFromEuler(_euler);
          const lobS = Math.max(0.85, p.radius * 1.65);
          _scale.setScalar(lobS);
          _mat4.compose(_pos, _quat, _scale);
          this.enemyLobPool.main.setMatrixAt(enemyLobIdx, _mat4);
          // Glossy chrome cube body (red emissive glow baked into enemyLobMat + soft red flare halo!)
          _color.setHex(0xf8fafc);
          this.enemyLobPool.main.setColorAt(enemyLobIdx, _color);
          this.enemyLobPool.outline.setMatrixAt(enemyLobIdx, _mat4);
          enemyLobIdx++;

          if (flareIdx < MAX_FLARES) {
            _pos.set(p.x, p.y, p.z);
            _quat.identity();
            _scale.setScalar(lobS * 1.72);
            _mat4.compose(_pos, _quat, _scale);
            this.beamFlarePool.setMatrixAt(flareIdx, _mat4);
            _color.setRGB(1.0, 0.14, 0.18);
            this.beamFlarePool.setColorAt(flareIdx++, _color);
          }

          const lSpd = Math.hypot(p.vx, p.vy, p.vz);
          if (lSpd > 0.4 && enemyProjTrailIdx < MAX_ENEMY_PROJ_TRAILS) {
            const ndx = p.vx / lSpd;
            const ndy = p.vy / lSpd;
            const ndz = p.vz / lSpd;
            _pos.set(p.x - ndx * lobS * 0.85, Math.max(0.15, p.y - ndy * lobS * 0.85), p.z - ndz * lobS * 0.85);
            _dir.set(ndx, ndy, ndz);
            _quat.setFromUnitVectors(_forward, _dir);
            _scale.set(lobS * 0.72, lobS * 0.72, lobS * 1.75);
            _mat4.compose(_pos, _quat, _scale);
            this.enemyProjTrailPool.setMatrixAt(enemyProjTrailIdx, _mat4);
            _color.setHex(0xef4444);
            this.enemyProjTrailPool.setColorAt(enemyProjTrailIdx++, _color);
          }
        }
        if (
          p.targetX !== undefined &&
          p.targetZ !== undefined &&
          this.isWorldVisible(p.targetX, p.targetZ, (p.aoeRadius ?? 2.3) + 1.0, 1.0) &&
          mortarDropCount < MAX_MORTARS
        ) {
          const prog = Math.max(0, Math.min(1, 1 - p.life / Math.max(0.1, p.maxLife)));
          let ds = this._mortarDropShadows[mortarDropCount];
          if (!ds) {
            ds = { x: p.targetX, z: p.targetZ, radius: p.aoeRadius ?? 2.3, prog };
            this._mortarDropShadows[mortarDropCount] = ds;
          } else {
            ds.x = p.targetX;
            ds.z = p.targetZ;
            ds.radius = p.aoeRadius ?? 2.3;
            ds.prog = prog;
          }
          mortarDropCount++;
        }
      } else if (p.kind === 'enemy_arrow' && enemyArrowIdx < MAX_ENEMY_ARROWS) {
        if (!this.isWorldVisible(p.x, p.z, p.radius + 1.4, 2.2)) continue;
        const projHex = p.visualColorHex ?? 0xf59e0b;
        const yaw = Math.atan2(p.vx, p.vz);
        _pos.set(p.x, p.y, p.z);
        _euler.set(0, yaw, p.spin * 0.35);
        _quat.setFromEuler(_euler);
        const arrowS = Math.max(1.05, p.radius * 2.1);
        _scale.setScalar(arrowS);
        _mat4.compose(_pos, _quat, _scale);
        this.enemyArrowPool.main.setMatrixAt(enemyArrowIdx, _mat4);
        _color.setHex(projHex);
        this.enemyArrowPool.main.setColorAt(enemyArrowIdx, _color);
        this.enemyArrowPool.outline.setMatrixAt(enemyArrowIdx, _mat4);
        enemyArrowIdx++;

        const aSpd = Math.hypot(p.vx, p.vz);
        if (aSpd > 0.2 && enemyProjTrailIdx < MAX_ENEMY_PROJ_TRAILS) {
          const dirX = p.vx / aSpd;
          const dirZ = p.vz / aSpd;
          _pos.set(p.x - dirX * arrowS * 1.12, p.y, p.z - dirZ * arrowS * 1.12);
          _euler.set(0, yaw, 0);
          _quat.setFromEuler(_euler);
          _scale.set(arrowS * 0.56, arrowS * 0.44, arrowS * 1.75);
          _mat4.compose(_pos, _quat, _scale);
          this.enemyProjTrailPool.setMatrixAt(enemyProjTrailIdx, _mat4);
          this.enemyProjTrailPool.setColorAt(enemyProjTrailIdx++, _color);
        }
      } else if (p.kind === 'star_boomerang' && starBoomerangIdx < MAX_STAR_BOOMERANGS) {
        if (!this.isWorldVisible(p.x, p.z, p.radius + 1.2, 2.0)) continue;
        const age = Math.max(0, p.maxLife - p.life);
        const emerge = age < 0.28 ? easeOutBack(age / 0.28) : 1.0;
        _pos.set(p.x, p.y, p.z);
        _euler.set(0, p.spin, 0);
        _quat.setFromEuler(_euler);
        const starS = p.radius * emerge;
        _scale.setScalar(starS);
        _mat4.compose(_pos, _quat, _scale);
        this.starBoomerangPool.main.setMatrixAt(starBoomerangIdx, _mat4);
        this.starBoomerangPool.outline.setMatrixAt(starBoomerangIdx, _mat4);
        starBoomerangIdx++;

        // Meteorite atmospheric fire aura bubble: active while outgoing OR grinding in boomerang_orbit
        if ((p.outgoing || (p.orbitPhaseTimer ?? 0) > 0) && starMeteorFireIdx < MAX_STAR_BOOMERANGS) {
          _pos.set(p.x, p.y, p.z);
          _euler.set(0, Math.atan2(p.vx, p.vz), 0);
          _quat.setFromEuler(_euler);
          const auraMult = (p.orbitPhaseTimer ?? 0) > 0 ? 1.12 : 1.0;
          _scale.set(starS * 0.91 * auraMult, starS * 0.31 * auraMult, starS * 1.08 * auraMult);
          _mat4.compose(_pos, _quat, _scale);
          this.starMeteorFirePool.setMatrixAt(starMeteorFireIdx++, _mat4);
        }
      } else if (p.kind === 'tesseract_mine' && tesseractMineIdx < MAX_TESSERACT_MINES) {
        if (!this.isWorldVisible(p.x, p.z, 1.8, 2.0)) continue;
        // Crisp tactical hypercube (2.5x smaller than old giant cubes, independent of blast radius)
        const age = Math.max(0, p.maxLife - p.life);
        const isArmed = p.armed !== undefined ? p.armed : age >= 0.40;
        const emerge = THREE.MathUtils.smoothstep(age, 0.12, 0.75);
        const bob = Math.sin(engine.elapsedSec * 4.2 + p.id) * 0.08;
        if (!isArmed && age < 0.75 && flareIdx < MAX_FLARES) {
          _pos.set(p.x, p.y + bob, p.z);
          _quat.identity();
          const glow = THREE.MathUtils.smoothstep(age, 0, 0.12) * (1 - emerge);
          _scale.setScalar(2.7 * glow);
          _mat4.compose(_pos, _quat, _scale);
          this.beamFlarePool.setMatrixAt(flareIdx, _mat4);
          this.beamFlarePool.setColorAt(flareIdx++, _color.setRGB(0.58, 0.88, 1));
        }
        if (emerge < 0.001) continue;
        _pos.set(p.x, p.y + bob, p.z);
        _euler.set(0.45 + 0.15 * Math.sin(p.spin), p.spin, 0.32);
        _quat.setFromEuler(_euler);
        const pulse = 1.0 + Math.sin(p.spin * 2) * 0.04 * emerge;
        const mineS = (p.variant === 'mine_supernova' ? 1.48 : p.isAwakened ? 1.32 : 1.15) * emerge * pulse;
        _scale.setScalar(mineS);
        _mat4.compose(_pos, _quat, _scale);
        this.tesseractMinePool.main.setMatrixAt(tesseractMineIdx, _mat4);
        this.tesseractMinePool.outline.setMatrixAt(tesseractMineIdx, _mat4);
        tesseractMineIdx++;
        if (isArmed && flareIdx < MAX_FLARES) {
          const armedPulse = 0.84 + 0.16 * Math.sin(engine.elapsedSec * 7.5 + p.id);
          _pos.set(p.x, 0.08, p.z);
          _quat.identity();
          _scale.setScalar(mineS * 2.1 * armedPulse);
          _mat4.compose(_pos, _quat, _scale);
          this.beamFlarePool.setMatrixAt(flareIdx, _mat4);
          this.beamFlarePool.setColorAt(flareIdx++, _color.setRGB(0.28, 0.72, 1.0));
        }
      }
    }

    // ~1.0s Spiral Energy Charge Telegraph inside hollow center of EVERY projectile-firing enemy!
    let donutFlareCount = 0;
    let chargeMoteIdx = 0;
    const maxChargeOrbs = Math.max(enemyOrbIdx, MAX_ENEMY_ORBS - 32);
    const arenaChargeHex =
      engine.config.arenaId === 'base'
        ? 0x38bdf8
        : engine.config.arenaId === 'fog_desert'
          ? 0xf59e0b
          : engine.config.arenaId === 'abyss'
            ? 0xc084fc
            : engine.config.arenaId === 'colossal_island'
              ? 0x34d399
              : 0xfb7185;
    for (let i = 0; i < engine.enemies.length && enemyOrbIdx < maxChargeOrbs; i++) {
      const e = engine.enemies[i];
      const hasOrbCharge = Boolean(e.orbChargeTimer && e.orbChargeTimer > 0);
      const hasLobCharge = Boolean(e.lobChargeTimer && e.lobChargeTimer > 0);
      if (hasOrbCharge || hasLobCharge) {
        if (!this.isWorldVisible(e.x, e.z, 2.6 + e.radius, 4.5)) continue;
        const remT = hasLobCharge ? (e.lobChargeTimer ?? 0) : (e.orbChargeTimer ?? 0);
        const maxT = hasLobCharge ? (e.lobChargeMax ?? 1.0) : (e.orbChargeMax ?? 1.0);
        const charge = 1 - Math.max(0, Math.min(1, remT / Math.max(0.1, maxT)));
        const s = e.radius * 1.25 * Math.min(1, e.spawnAnim / 0.3);
        const yBob =
          e.kind === 'pylon_warden'
            ? 1.62 * s + Math.sin(engine.elapsedSec * 1.8 + e.id) * 0.08
            : e.kind === 'tetra_archer'
              ? 1.16 * s + Math.sin(engine.elapsedSec * 2.6 + e.id) * 0.09
              : e.kind === 'torus_weaver' || e.kind === 'torus_sentinel'
                ? 1.22 * s + Math.sin(engine.elapsedSec * 3.4 + e.id) * 0.14
                : 1.12 * s + Math.sin(engine.elapsedSec * 2.4 + e.id) * 0.08;

        // Growing spinning sculpted cage & luminous core right inside the hollow enemy
        _pos.set(e.x, yBob, e.z);
        _euler.set(engine.elapsedSec * (4.0 + charge * 6.0), engine.elapsedSec * (5.2 + charge * 7.0), 0);
        _quat.setFromEuler(_euler);
        const coreScale = (0.22 + charge * 0.92) * (e.projectileScaleMult ?? 1.0);
        _scale.setScalar(coreScale);
        _mat4.compose(_pos, _quat, _scale);
        this.enemyOrbPool.main.setMatrixAt(enemyOrbIdx, _mat4);
        _color.setHex(arenaChargeHex).lerp(RELIC_WHITE, charge * 0.35);
        this.enemyOrbPool.main.setColorAt(enemyOrbIdx, _color);
        this.enemyOrbPool.outline.setMatrixAt(enemyOrbIdx, _mat4);

        this.enemyOrbCorePool.setMatrixAt(enemyOrbIdx, _mat4);
        _color.lerp(RELIC_WHITE, 0.65);
        this.enemyOrbCorePool.setColorAt(enemyOrbIdx, _color);
        enemyOrbIdx++;

        // 4 spiraling energy motes converging into the hollow core
        const spiralR = (1 - charge) * Math.max(0.9, e.radius * 1.45) + 0.14;
        for (let m = 0; m < 4 && chargeMoteIdx < MAX_CHARGE_MOTES; m++) {
          const ang = engine.elapsedSec * 8.8 + m * (Math.PI * 0.5) + charge * 4.5 + e.id;
          const elev = Math.sin(ang * 1.5 + m) * spiralR * 0.42;
          _pos.set(e.x + Math.cos(ang) * spiralR, yBob + elev, e.z + Math.sin(ang) * spiralR);
          _euler.set(ang, ang * 1.3, 0);
          _quat.setFromEuler(_euler);
          _scale.setScalar((0.55 + charge * 0.75) * (e.projectileScaleMult ?? 1.0));
          _mat4.compose(_pos, _quat, _scale);
          this.enemyChargeMotePool.setMatrixAt(chargeMoteIdx, _mat4);
          this.enemyChargeMotePool.setColorAt(chargeMoteIdx++, _color);
        }

        let df = this._donutChargeFlares[donutFlareCount];
        if (!df) {
          df = { x: e.x, y: yBob, z: e.z, charge };
          this._donutChargeFlares[donutFlareCount] = df;
        } else {
          df.x = e.x;
          df.y = yBob;
          df.z = e.z;
          df.charge = charge;
        }
        donutFlareCount++;
      }
    }

    // Ground drop-shadow indicators for falling Bloc (mortar) projectiles (0.8s advance warning)
    for (let m = 0; m < mortarDropCount; m++) {
      const ds = this._mortarDropShadows[m];
      if (m < MAX_MORTARS) {
        _pos.set(ds.x, 0.03, ds.z);
        _quat.identity();
        const shadowDiam = ds.radius * (0.45 + ds.prog * 1.35);
        _scale.set(shadowDiam, 1, shadowDiam);
        _mat4.compose(_pos, _quat, _scale);
        this.dropShadowPool.setMatrixAt(m, _mat4);
      }
    }
    this.syncInstancedMesh(this.dropShadowPool, Math.min(mortarDropCount, MAX_MORTARS));
    this.syncPoolCounts(this.lancePool, lanceIdx);
    this.syncInstancedMesh(this.lanceTrailPool, lanceTrailIdx);
    this.syncPoolCounts(this.cubePool, cubeIdx);
    this.syncInstancedMesh(this.cubeTrailPool, cubeTrailIdx);
    this.syncPoolCounts(this.scythePool, scytheIdx);
    this.syncInstancedMesh(this.scytheGhostPool, scytheGhostIdx, true);
    this.syncInstancedMesh(this.scytheSlashPool, scytheSlashIdx, true);
    this.syncPoolCounts(this.familiarBoltPool, famBoltIdx);
    this.syncPoolCounts(this.discPool, discIdx);
    this.syncPoolCounts(this.mortarPool, mortarIdx);
    this.syncPoolCounts(this.starBoomerangPool, starBoomerangIdx);
    this.syncInstancedMesh(this.starMeteorFirePool, starMeteorFireIdx);
    this.syncPoolCounts(this.tesseractMinePool, tesseractMineIdx);
    this.syncPoolCounts(this.enemyOrbPool, enemyOrbIdx, true);
    this.syncInstancedMesh(this.enemyOrbCorePool, enemyOrbIdx, true);
    this.syncPoolCounts(this.enemyLobPool, enemyLobIdx);
    if (enemyLobIdx > 0 && this.enemyLobPool.main.instanceColor) {
      this.enemyLobPool.main.instanceColor.needsUpdate = true;
    }
    this.syncPoolCounts(this.enemyArrowPool, enemyArrowIdx);
    if (enemyArrowIdx > 0 && this.enemyArrowPool.main.instanceColor) {
      this.enemyArrowPool.main.instanceColor.needsUpdate = true;
    }
    this.enemyProjWakeMat.uniforms.uTime.value = engine.elapsedSec;
    this.syncInstancedMesh(this.enemyProjTrailPool, enemyProjTrailIdx, true);
    this.syncInstancedMesh(this.enemyChargeMotePool, chargeMoteIdx, true);
    this.syncInstancedMesh(this.modifierAuraRingPool, 0, true);

    const pylonTierCounts = this._pylonTierCounts;
    pylonTierCounts.fill(0);
    let pylonOrbIdx = 0;
    let vortexIdx = 0, vortexRingIdx = 0;
    let trailTileIdx = 0;
    let whipScarIdx = 0;
    let pendulumBreachIdx = 0;
    let teleIdx = 0;
    let slamTeleIdx = 0;
    let craterIdx = 0;
    let barrierIdx = 0;
    let monolithCrackIdx = 0;
    let beamInnerIdx = 0;
    let arcIdx = 0;
    let guilFrameIdx = 0;
    let guilArchIdx = 0;
    let guilBladeIdx = 0;
    let prismNodeIdx = 0;
    let prismHaloIdx = 0;
    let prismBifrostIdx = 0;
    let prismScorchIdx = 0;
    let prismGuideIdx = 0;
    let vortexGlassIdx = 0;
    this.prismBifrostMat.uniforms.uTime.value = engine.elapsedSec;
    this.prismGuideMat.uniforms.uTime.value = engine.elapsedSec;
    this.prismScorchMat.uniforms.uTime.value = engine.elapsedSec;
    this.vortexGlassHoleMat.uniforms.uTime.value = engine.elapsedSec;
    this.trailChainBuckets[0].length = 0;
    this.trailChainBuckets[1].length = 0;
    this.trailChainBuckets[2].length = 0;
    for (let s = 0; s < this.trailGroundRibbonSlots.length; s++) {
      this.trailGroundRibbonSlots[s].mesh.visible = false;
      this.trailGroundRibbonSlots[s].geo.setDrawRange(0, 0);
      this.trailCurtainRibbonSlots[s].mesh.visible = false;
      this.trailCurtainRibbonSlots[s].geo.setDrawRange(0, 0);
    }
    for (let s = 0; s < this.sealedPolySlots.length; s++) {
      this.sealedPolySlots[s].fillMesh.visible = false;
      this.sealedPolySlots[s].edgeMesh.visible = false;
    }
    let singMonolithIdx = 0;
    for (let sm = 0; sm < this.singularityMonoliths.length; sm++) {
      this.singularityMonoliths[sm].group.visible = false;
    }

    for (let i = 0; i < engine.zones.length; i++) {
      const z = engine.zones[i];
      if (z.kind === 'guillotine_frame') {
        if (!this.isWorldVisible(z.x, z.z, z.radius * 1.6 + 1.5, 9.0)) continue;
        const lockDur = Math.max(0.05, z.lockDuration ?? 0.55);
        const elapsed = Math.max(0, z.maxLife - z.life);
        const lockProg = Math.min(1, elapsed / lockDur);
        const postSnap = Math.max(0, elapsed - lockDur);
        const snapDur = Math.max(0.1, z.maxLife - lockDur);
        const snapFade = z.snapped ? Math.max(0, 1 - postSnap / snapDur) : 0;
        const ang = z.dirAngle ?? 0;

        // Subtle architectural corner brackets & floor impact scar
        if (guilFrameIdx < MAX_GUILLOTINES) {
          _pos.set(z.x, 0.09, z.z);
          _euler.set(0, -ang, 0);
          _quat.setFromEuler(_euler);
          const frameS = z.radius * (z.snapped ? 1.0 + (1 - snapFade) * 0.06 : 1.02 - lockProg * 0.02);
          _scale.set(frameS, 1, frameS);
          _mat4.compose(_pos, _quat, _scale);
          this.guillotineFramePool.setMatrixAt(guilFrameIdx, _mat4);
          _color.setRGB(lockProg, z.isGrid ? 1.0 : 0.0, snapFade);
          this.guillotineFramePool.setColorAt(guilFrameIdx++, _color);
        }

        // Monumental Obsidian Arch emerging from the floor + Heavy Beveled Blade slamming straight down!
        const emergeScale = z.snapped
          ? Math.min(1, snapFade * 2.4)
          : easeOutBack(Math.min(1, lockProg * 1.75));
        const archHalfSpan = z.radius * 0.96;
        const archHeightScale = (1.72 + Math.min(0.57, z.radius * 0.09)) * Math.max(0.01, emergeScale);
        const archDepthScale = Math.max(0.9, z.radius * 0.24);
        const archTopY = 2.52 * archHeightScale;

        // Blade hovers trembling inside the upper arch during lock, then plummets vertically at snap!
        const dropProg = z.snapped ? Math.min(1, postSnap / 0.075) : 0;
        const dropEase = dropProg * dropProg * dropProg;
        const bladeHighY = Math.max(1.2, archTopY * 0.78);
        const bladeLowY = 0.62 * (0.85 + Math.min(0.45, z.radius * 0.05));
        const tremble = !z.snapped ? Math.sin(engine.elapsedSec * 58.0 + z.id) * 0.055 * lockProg : 0;
        const bladeY = (bladeHighY + (bladeLowY - bladeHighY) * dropEase + tremble) * Math.max(0.01, emergeScale);
        const bladeScaleY = (0.95 + Math.min(0.42, z.radius * 0.06)) * Math.max(0.01, emergeScale);
        const bladeScaleZ = (1.05 + (z.snapped ? 0.28 * snapFade : 0)) * Math.max(0.01, emergeScale);

        const axes = z.isGrid ? 2 : 1;
        for (let ax = 0; ax < axes; ax++) {
          const cutAng = ang + ax * (Math.PI * 0.5);
          if (guilArchIdx < MAX_GUILLOTINES * 2) {
            _pos.set(z.x, 0, z.z);
            _euler.set(0, -cutAng, 0);
            _quat.setFromEuler(_euler);
            _scale.set(archHalfSpan, archHeightScale, archDepthScale);
            _mat4.compose(_pos, _quat, _scale);
            this.guillotineArchPool.main.setMatrixAt(guilArchIdx, _mat4);
            this.guillotineArchPool.outline.setMatrixAt(guilArchIdx, _mat4);
            guilArchIdx++;
          }
          if (guilBladeIdx < MAX_GUILLOTINES * 2) {
            _pos.set(z.x, bladeY, z.z);
            _euler.set(0, -cutAng, 0);
            _quat.setFromEuler(_euler);
            _scale.set(archHalfSpan * 0.98, bladeScaleY, bladeScaleZ);
            _mat4.compose(_pos, _quat, _scale);
            this.guillotineBladePool.main.setMatrixAt(guilBladeIdx, _mat4);
            this.guillotineBladePool.outline.setMatrixAt(guilBladeIdx, _mat4);
            guilBladeIdx++;
          }
        }
        continue;
      }
      if (z.kind === 'pylon') {
        if (!this.isWorldVisible(z.x, z.z, 2.5, 6.0)) continue;
        const pylonRank = Math.max(1, Math.min(6, z.rank ?? (z.isAwakened ? 6 : 1)));
        const tierIdx = Math.min(4, pylonRank - 1);
        const tCount = pylonTierCounts[tierIdx];
        const pylonAge = Math.max(0, z.maxLife - z.life);
        const pylonEmerge = pylonAge < 0.35 ? easeOutBack(pylonAge / 0.35) : 1.0;
        if (tCount < MAX_PYLONS) {
          // Smooth ground-emergence (< 0.35s) rising cleanly into place
          const towerScale = (pylonRank >= 6 ? 1.16 : 1.0) * pylonEmerge;
          _pos.set(z.x, 0, z.z);
          _euler.set(0, (z.id * 1.618) % (Math.PI * 2), 0);
          _quat.setFromEuler(_euler);
          _scale.setScalar(towerScale);
          _mat4.compose(_pos, _quat, _scale);
          const tPool = this.pylonPools[tierIdx];
          tPool.main.setMatrixAt(tCount, _mat4);
          tPool.outline.setMatrixAt(tCount, _mat4);
          pylonTierCounts[tierIdx] = tCount + 1;
        }

        // Elevated luminous energy sphere hovering clearly above the tiered Tesla spire!
        if (pylonOrbIdx < MAX_PYLONS) {
          const orbY = (2.55 + pylonRank * 0.36) * pylonEmerge + Math.sin(engine.elapsedSec * 4.5 + z.id) * 0.16;
          _pos.set(z.x, orbY, z.z);
          _quat.identity();
          const pulseS =
            ((0.86 + pylonRank * 0.1) + Math.sin(engine.elapsedSec * 7.0 + z.id) * 0.08) * pylonEmerge;
          _scale.setScalar(pulseS);
          _mat4.compose(_pos, _quat, _scale);
          this.pylonOrbPool.setMatrixAt(pylonOrbIdx++, _mat4);

          if (flareIdx < MAX_FLARES) {
            _pos.set(z.x, orbY, z.z);
            _quat.identity();
            _scale.setScalar((1.2 + pylonRank * 0.14) * pylonEmerge);
            _mat4.compose(_pos, _quat, _scale);
            this.beamFlarePool.setMatrixAt(flareIdx, _mat4);
            _color.setRGB(1, 1, 1);
            this.beamFlarePool.setColorAt(flareIdx++, _color);
          }
        }
      } else if (z.kind === 'whip_scar' && whipScarIdx < MAX_WHIPS) {
        const lifeRatio = Math.max(0, Math.min(1, z.life / Math.max(0.01, z.maxLife)));
        const len = Math.min(24.0, z.length ?? 14);
        const scarW = Math.min(4.8, Math.max(2.2, (z.width ?? 5.0) * 0.45));
        const cosA = z.tx;
        const sinA = z.tz;
        const midX = z.x + cosA * (len * 0.5);
        const midZ = z.z + sinA * (len * 0.5);
        if (!this.isWorldVisible(midX, midZ, len * 0.5 + scarW * 0.5, 4.0)) continue;
        const yaw = Math.atan2(cosA, sinA);
        const scarSeed = (z.id * 37) % 100;
        const open = THREE.MathUtils.smoothstep(z.maxLife - z.life, 0, 0.28);

        // 1. Fine carved luminous ground gash (zero thick black stain)
        _pos.set(midX, 0.08, midZ);
        _euler.set(0, yaw, 0);
        _quat.setFromEuler(_euler);
        _scale.set(scarW, 1, len);
        _mat4.compose(_pos, _quat, _scale);
        this.whipScarGroundPool.setMatrixAt(whipScarIdx, _mat4);
        _color.setRGB(lifeRatio, (z.sweepSign ?? 1) > 0 ? 1.0 : 0.0, scarSeed + 0.5 * open);
        this.whipScarGroundPool.setColorAt(whipScarIdx, _color);

        // 2. Tall roaring Bifrost aurora light veil rising directly from the carved ground slash
        _pos.set(midX, 0.06, midZ);
        _euler.set(0, yaw, 0);
        _quat.setFromEuler(_euler);
        _scale.set(scarW, 4.1, len);
        _mat4.compose(_pos, _quat, _scale);
        this.whipScarLightPool.setMatrixAt(whipScarIdx, _mat4);
        this.whipScarLightPool.setColorAt(whipScarIdx, _color);
        whipScarIdx++;
      } else if (z.kind === 'pendulum_breach' && pendulumBreachIdx < MAX_PENDULUM_BREACHES) {
        const age = Math.max(0, z.maxLife - z.life);
        const lifeRatio = Math.max(0, Math.min(1, z.life / Math.max(0.01, z.maxLife)));
        const carveDur = Math.max(0.15, z.beamDuration ?? 0.65);
        const carveT = Math.max(0, Math.min(1, age / carveDur));
        const len = z.length ?? 40;
        const breachW = z.width ?? 2.6;
        const cosA = z.tx;
        const sinA = z.tz;
        const midX = z.x + cosA * (len * 0.5);
        const midZ = z.z + sinA * (len * 0.5);
        if (!this.isWorldVisible(midX, midZ, len * 0.5 + breachW * 0.5, 5.0)) continue;
        const yaw = Math.atan2(cosA, sinA);

        // Open -> hold -> close back cleanly into a thin spatial scratch
        let openAmt = 0;
        if (z.isAwakened) {
          const openEnv = Math.min(1, age / Math.max(0.15, carveDur * 0.55));
          const closeEnv = Math.min(1, lifeRatio / 0.24);
          openAmt = openEnv * closeEnv;
        } else {
          const openEnv = Math.min(1, age / Math.max(0.12, carveDur * 0.45));
          const closeEnv = Math.min(1, lifeRatio / 0.56);
          openAmt = openEnv * closeEnv;
        }

        _pos.set(midX, 0.085, midZ);
        _euler.set(0, yaw, 0);
        _quat.setFromEuler(_euler);
        _scale.set(breachW * 1.15, 1, len);
        _mat4.compose(_pos, _quat, _scale);
        this.pendulumBreachGroundPool.setMatrixAt(pendulumBreachIdx, _mat4);
        _color.setRGB(carveT, openAmt, z.isAwakened ? 1.0 : 0.0);
        this.pendulumBreachGroundPool.setColorAt(pendulumBreachIdx, _color);

        _pos.set(midX, 0.07, midZ);
        _euler.set(0, yaw, 0);
        _quat.setFromEuler(_euler);
        _scale.set(breachW, z.isAwakened ? 4.35 : 2.75, len);
        _mat4.compose(_pos, _quat, _scale);
        this.pendulumBreachSlashPool.setMatrixAt(pendulumBreachIdx, _mat4);
        this.pendulumBreachSlashPool.setColorAt(pendulumBreachIdx, _color);
        pendulumBreachIdx++;
      } else if (z.kind === 'relic_singularity' && singMonolithIdx < this.singularityMonoliths.length) {
        if (!this.isWorldVisible(z.x, z.z, z.radius + 2.0, 4.5)) continue;
        const slot = this.singularityMonoliths[singMonolithIdx++];
        const sAge = Math.max(0, z.maxLife - z.life);
        const sEmerge = sAge < 0.28 ? easeOutBack(sAge / 0.28) : 1.0;
        const sFade = z.life < 0.45 ? Math.max(0.05, z.life / 0.45) : 1.0;
        const sScale = Math.max(0.15, sEmerge * sFade);
        const coreY = 1.65 + Math.sin(engine.elapsedSec * 3.8 + z.id) * 0.16;
        slot.group.visible = true;
        slot.group.position.set(z.x, 0, z.z);
        slot.core.position.set(0, coreY, 0);
        slot.core.rotation.set(engine.elapsedSec * 1.15, engine.elapsedSec * 1.75 + z.id, engine.elapsedSec * 0.65);
        slot.core.scale.setScalar(sScale);
        slot.cageA.position.set(0, coreY, 0);
        slot.cageA.rotation.set(-engine.elapsedSec * 0.72, engine.elapsedSec * 1.25 + z.id, engine.elapsedSec * 0.4);
        slot.cageA.scale.setScalar(sScale * (1.0 + Math.sin(engine.elapsedSec * 5.2 + z.id) * 0.06));
        slot.cageB.position.set(0, coreY, 0);
        slot.cageB.rotation.set(engine.elapsedSec * 1.35, -engine.elapsedSec * 1.55 - z.id, -engine.elapsedSec * 0.8);
        slot.cageB.scale.setScalar(sScale);
        const outerHalf = z.radius * 0.72 * sScale;
        slot.floorOuter.position.set(0, 0.06, 0);
        slot.floorOuter.rotation.set(0, engine.elapsedSec * 0.42 + z.id, 0);
        slot.floorOuter.scale.set(outerHalf, 1, outerHalf);
        const pullCycle = (engine.elapsedSec * 1.15 + z.id * 0.37) % 1;
        const innerHalf = Math.max(0.25, outerHalf * (1.0 - pullCycle * 0.85));
        slot.floorInner.position.set(0, 0.075, 0);
        slot.floorInner.rotation.set(0, -engine.elapsedSec * 0.78 + Math.PI * 0.25, 0);
        slot.floorInner.scale.set(innerHalf, 1, innerHalf);
        slot.floorInnerMat.opacity = Math.sin(pullCycle * Math.PI) * 0.9 * sFade;
      } else if (
        (z.kind === 'vortex_rift' ||
          z.kind === 'wormhole_in' ||
          z.kind === 'wormhole_out') &&
        vortexIdx < MAX_VORTEX
      ) {
        if (!this.isWorldVisible(z.x, z.z, z.radius * 1.5 + 1.0, 4.0)) continue;
        const vAge = Math.max(0, z.maxLife - z.life);
        const vEmerge = vAge < 0.32 ? easeOutBack(vAge / 0.32) : 1.0;
        const baseGrowth = Math.max(0, z.radius - 1.55) * 0.32;
        const rawCoreScale =
          Math.max(
            0.84,
            Math.min(2.15, 0.85 * engine.playerScale + baseGrowth + (z.absorbedCount ?? 0) * 0.03)
          ) * vEmerge;
        const haloRad = Math.max(rawCoreScale * 2.75, z.radius * 1.42);
        const baseCoreY = Math.max(1.25, rawCoreScale * 0.72 + 0.42, haloRad * 0.14 + 0.36);

        if (z.vortexIsCollapsing) {
          // Black hole melts into the ground while shrinking
          const collapseProg = 1.0 - Math.max(0, z.vortexCollapseTimer ?? 1.5) / 1.5;
          const sink = THREE.MathUtils.smoothstep(collapseProg, 0, 0.84);
          const sinkY = THREE.MathUtils.lerp(baseCoreY, -0.18, sink);
          const sinkScale = rawCoreScale * (1 - sink);
          if (collapseProg < 0.62) {
            const belt = haloRad * (1 - THREE.MathUtils.smoothstep(collapseProg, 0, 0.62));
            _pos.set(z.x, sinkY, z.z);
            _euler.set(0.10*(1-sink), engine.elapsedSec*0.75 + z.id + sink*3, 0.06*(1-sink));
            _quat.setFromEuler(_euler);
            _scale.set(belt, 1, belt);
            _mat4.compose(_pos, _quat, _scale);
            this.vortexRingPool.setMatrixAt(vortexRingIdx, _mat4);
            this.vortexRingPool.setColorAt(vortexRingIdx++, _color.setRGB(0,1,1));
          }

          if (sinkScale > 0.04) {
            _pos.set(z.x, sinkY, z.z);
            _euler.set(
              engine.elapsedSec * 0.95,
              engine.elapsedSec * 2.35 + z.id + sink*4,
              engine.elapsedSec * 0.65
            );
            _quat.setFromEuler(_euler);
            _scale.setScalar(sinkScale);
            _mat4.compose(_pos, _quat, _scale);
            this.vortexCorePool.main.setMatrixAt(vortexIdx, _mat4);
            this.vortexCorePool.outline.setMatrixAt(vortexIdx, _mat4);
            vortexIdx++;
          }

          // Render Dimensional Glass Hole Sink on the ground (optical glass wormhole devouring weak enemies)
          if (vortexGlassIdx < 16) {
            _pos.set(z.x, 0.05, z.z);
            _euler.set(0, engine.elapsedSec * 0.6 + z.id, 0);
            _quat.setFromEuler(_euler);
            const holeScale = z.radius * 2.1 * THREE.MathUtils.smoothstep(collapseProg, 0, 0.32) * (1 - THREE.MathUtils.smoothstep(collapseProg, 0.5, 1));
            _scale.set(holeScale, 1, holeScale);
            _mat4.compose(_pos, _quat, _scale);
            this.vortexGlassHolePool.setMatrixAt(vortexGlassIdx, _mat4);
            _color.setRGB(collapseProg, 1.0, 1.0);
            this.vortexGlassHolePool.setColorAt(vortexGlassIdx++, _color);
          }
        } else {
          // Active Flight Black Hole + Equatorial Accretion Belt
          _pos.set(z.x, baseCoreY, z.z);
          _euler.set(
            engine.elapsedSec * 0.95,
            engine.elapsedSec * 2.35 + z.id,
            engine.elapsedSec * 0.65
          );
          _quat.setFromEuler(_euler);
          _scale.setScalar(rawCoreScale);
          _mat4.compose(_pos, _quat, _scale);
          this.vortexCorePool.main.setMatrixAt(vortexIdx, _mat4);
          this.vortexCorePool.outline.setMatrixAt(vortexIdx, _mat4);

          _pos.set(z.x, baseCoreY, z.z);
          _euler.set(0.10, engine.elapsedSec * 0.75 + z.id, 0.06);
          _quat.setFromEuler(_euler);
          _scale.set(haloRad, 1, haloRad);
          _mat4.compose(_pos, _quat, _scale);
          this.vortexRingPool.setMatrixAt(vortexRingIdx, _mat4);
          const typeCode = z.kind === 'wormhole_in' ? 0.5 : z.kind === 'wormhole_out' ? 1.0 : 0.0;
          const spinDir = z.kind === 'wormhole_out' ? 0.0 : 1.0;
          _color.setRGB(typeCode, 1.0, spinDir);
          this.vortexRingPool.setColorAt(vortexRingIdx++, _color);
          vortexIdx++;
        }
      } else if (z.kind === 'trail_tile') {
        const chainIdx = z.sideSign === -1 ? 1 : z.sideSign === 1 ? 2 : 0;
        this.trailChainBuckets[chainIdx].push(z);
      } else if (z.kind === 'trail_polygon_flash' && z.polygonPoints && z.polygonPoints.length >= 3) {
        if (!this.isWorldVisible(z.x, z.z, z.radius + 3.0, 2.0)) continue;
        // Bind a pre-allocated triangulated collapse slot
        let slot = this.sealedPolySlots.find((s) => s.zoneId === z.id);
        if (!slot) {
          slot = this.sealedPolySlots.find((s) => !s.fillMesh.visible) ?? this.sealedPolySlots[0];
          slot.zoneId = z.id;
          slot.isInferno = z.variant === 'trail_inferno';
          const pts = z.polygonPoints;
          const step = pts.length > 18 ? Math.ceil(pts.length / 18) : 1;
          const sampled: Array<{ x: number; z: number }> = [];
          for (let k = 0; k < pts.length; k += step) sampled.push(pts[k]);
          const nPts = sampled.length;
          let cx = 0;
          let cz = 0;
          for (let k = 0; k < nPts; k++) {
            cx += sampled[k].x;
            cz += sampled[k].z;
          }
          cx /= Math.max(1, nPts);
          cz /= Math.max(1, nPts);
          const midPts = sampled.map((pt, k) => {
            const jx = Math.sin(z.id * 3.1 + k * 7.7) * 0.06;
            const jz = Math.cos(z.id * 2.3 + k * 5.3) * 0.06;
            return {
              x: pt.x + (cx - pt.x) * (0.48 + jx),
              z: pt.z + (cz - pt.z) * (0.48 + jz),
            };
          });
          let tIdx = 0;
          const pushTri = (
            ax: number,
            az: number,
            bx: number,
            bz: number,
            tx: number,
            tz: number,
            seedN: number
          ) => {
            if (tIdx >= slot!.tris.length) return;
            const tr = slot!.tris[tIdx++];
            tr.x0 = ax;
            tr.z0 = az;
            tr.x1 = bx;
            tr.z1 = bz;
            tr.x2 = tx;
            tr.z2 = tz;
            tr.cx = (ax + bx + tx) / 3;
            tr.cz = (az + bz + tz) / 3;
            const rAng = seedN * 2.39996 + z.id;
            tr.rx = Math.cos(rAng);
            tr.rz = Math.sin(rAng);
            tr.fallMult = 0.72 + ((seedN * 17) % 10) * 0.055;
          };
          for (let k = 0; k < nPts; k++) {
            const nk = (k + 1) % nPts;
            const p0 = sampled[k];
            const p1 = sampled[nk];
            const m0 = midPts[k];
            const m1 = midPts[nk];
            if ((k + z.id) % 2 === 0) {
              pushTri(p0.x, p0.z, p1.x, p1.z, m1.x, m1.z, k * 3 + 1);
              pushTri(p0.x, p0.z, m1.x, m1.z, m0.x, m0.z, k * 3 + 2);
            } else {
              pushTri(p0.x, p0.z, p1.x, p1.z, m0.x, m0.z, k * 3 + 1);
              pushTri(p1.x, p1.z, m1.x, m1.z, m0.x, m0.z, k * 3 + 2);
            }
            pushTri(m0.x, m0.z, m1.x, m1.z, cx, cz, k * 3 + 3);
          }
          slot.triCount = Math.min(54, tIdx);
          slot.wallPts = sampled.slice(0, 18);
        }

        const age = Math.max(0, z.maxLife - z.life);
        const fp = slot.fillPosArr;
        const fc = slot.fillColArr;
        const ep = slot.edgePosArr;

        if (slot.isInferno) {
          // Cage Cristalline: persistent glowing cyan-violet prism floor + rising perimeter crystal walls
          const openEnv = Math.min(1, age / 0.25);
          const closeEnv = z.life < 0.22 ? Math.max(0, z.life / 0.22) : 1;
          const pulse = 0.5 + 0.5 * Math.sin(age * 9.0);
          const floorFade = openEnv * closeEnv;
          slot.fillMat.opacity = 0.44 * floorFade;
          slot.edgeMat.opacity = 0.92 * floorFade;

          const cr = 0.28 + 0.25 * pulse;
          const cg = 0.78 + 0.16 * pulse;
          const cb = 0.98;

          for (let t = 0; t < slot.triCount; t++) {
            const tr = slot.tris[t];
            const yFloor = 0.085 + 0.04 * openEnv;
            const baseF = t * 9;
            fp[baseF] = tr.x0; fp[baseF + 1] = yFloor; fp[baseF + 2] = tr.z0;
            fp[baseF + 3] = tr.x1; fp[baseF + 4] = yFloor; fp[baseF + 5] = tr.z1;
            fp[baseF + 6] = tr.x2; fp[baseF + 7] = yFloor; fp[baseF + 8] = tr.z2;
            for (let c = 0; c < 9; c += 3) {
              fc[baseF + c] = cr;
              fc[baseF + c + 1] = cg;
              fc[baseF + c + 2] = cb;
            }
            const baseE = t * 18;
            ep[baseE] = tr.x0; ep[baseE + 1] = yFloor + 0.008; ep[baseE + 2] = tr.z0;
            ep[baseE + 3] = tr.x1; ep[baseE + 4] = yFloor + 0.008; ep[baseE + 5] = tr.z1;
            ep[baseE + 6] = tr.x1; ep[baseE + 7] = yFloor + 0.008; ep[baseE + 8] = tr.z1;
            ep[baseE + 9] = tr.x2; ep[baseE + 10] = yFloor + 0.008; ep[baseE + 11] = tr.z2;
            ep[baseE + 12] = tr.x2; ep[baseE + 13] = yFloor + 0.008; ep[baseE + 14] = tr.z2;
            ep[baseE + 15] = tr.x0; ep[baseE + 16] = yFloor + 0.008; ep[baseE + 17] = tr.z0;
          }

          let totalTris = slot.triCount;
          let totalEdgeFloats = slot.triCount * 18;
          const wPts = slot.wallPts;
          const nWalls = wPts.length;
          const wallH = 2.25 * openEnv * closeEnv;
          for (let wi = 0; wi < nWalls && totalTris + 2 <= 108; wi++) {
            const p0 = wPts[wi];
            const p1 = wPts[(wi + 1) % nWalls];
            const y0 = 0.08;
            const y1 = y0 + wallH * (0.92 + 0.08 * Math.sin(age * 7.0 + wi));
            const shade = wi % 2 === 0 ? 1.0 : 0.82;
            const wr = (0.34 + 0.28 * pulse) * shade;
            const wg = 0.86 * shade;
            const wb = 0.99;

            const baseF1 = totalTris * 9;
            fp[baseF1] = p0.x; fp[baseF1 + 1] = y0; fp[baseF1 + 2] = p0.z;
            fp[baseF1 + 3] = p1.x; fp[baseF1 + 4] = y0; fp[baseF1 + 5] = p1.z;
            fp[baseF1 + 6] = p1.x; fp[baseF1 + 7] = y1; fp[baseF1 + 8] = p1.z;
            fc[baseF1] = wr; fc[baseF1 + 1] = wg; fc[baseF1 + 2] = wb;
            fc[baseF1 + 3] = wr; fc[baseF1 + 4] = wg; fc[baseF1 + 5] = wb;
            fc[baseF1 + 6] = 0.94; fc[baseF1 + 7] = 0.97; fc[baseF1 + 8] = 1.0;

            const baseF2 = (totalTris + 1) * 9;
            fp[baseF2] = p0.x; fp[baseF2 + 1] = y0; fp[baseF2 + 2] = p0.z;
            fp[baseF2 + 3] = p1.x; fp[baseF2 + 4] = y1; fp[baseF2 + 5] = p1.z;
            fp[baseF2 + 6] = p0.x; fp[baseF2 + 7] = y1; fp[baseF2 + 8] = p0.z;
            fc[baseF2] = wr; fc[baseF2 + 1] = wg; fc[baseF2 + 2] = wb;
            fc[baseF2 + 3] = 0.94; fc[baseF2 + 4] = 0.97; fc[baseF2 + 5] = 1.0;
            fc[baseF2 + 6] = 0.94; fc[baseF2 + 7] = 0.97; fc[baseF2 + 8] = 1.0;
            totalTris += 2;

            // Top rim + vertical corner pillar in crisp #0E0E10 ink
            ep[totalEdgeFloats++] = p0.x; ep[totalEdgeFloats++] = y1; ep[totalEdgeFloats++] = p0.z;
            ep[totalEdgeFloats++] = p1.x; ep[totalEdgeFloats++] = y1; ep[totalEdgeFloats++] = p1.z;
            ep[totalEdgeFloats++] = p0.x; ep[totalEdgeFloats++] = y0; ep[totalEdgeFloats++] = p0.z;
            ep[totalEdgeFloats++] = p0.x; ep[totalEdgeFloats++] = y1; ep[totalEdgeFloats++] = p0.z;
          }

          const fGeo = slot.fillMesh.geometry;
          fGeo.setDrawRange(0, totalTris * 3);
          (fGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
          (fGeo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;

          const eGeo = slot.edgeMesh.geometry;
          eGeo.setDrawRange(0, totalEdgeFloats / 3);
          (eGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
        } else {
          // Standard / Tissage Symétrique optical prism slab lifting cleanly then tilting down
          const illT = Math.min(1, age / 0.24);
          const fallT = age > 0.24 ? Math.min(1, (age - 0.24) / Math.max(0.1, z.maxLife - 0.24)) : 0;
          const shrink = age <= 0.24 ? 0.98 - 0.08 * illT : 0.90 - 0.16 * fallT;

          let cr: number;
          let cg: number;
          let cb: number;
          if (age <= 0.24) {
            cr = 0.94 - 0.22 * illT;
            cg = 0.98 - 0.12 * illT;
            cb = 1.0;
          } else {
            cr = 0.72 - 0.28 * fallT;
            cg = 0.86 - 0.34 * fallT;
            cb = 0.99 - 0.18 * fallT;
          }

          const alphaFade = fallT > 0.72 ? Math.max(0, (1 - fallT) / 0.28) : 1;
          slot.fillMat.opacity = 0.76 * alphaFade;
          slot.edgeMat.opacity = 0.95 * alphaFade;

          for (let t = 0; t < slot.triCount; t++) {
            const tr = slot.tris[t];
            const tiltAng = fallT * 1.15;
            const cosT = Math.cos(tiltAng);
            const sinT = Math.sin(tiltAng);
            const yDrop = age <= 0.24 ? 0.08 + Math.sin(illT * Math.PI) * 0.24 : 0.08 - fallT * fallT * 2.8 * tr.fallMult;

            const transformVert = (vx: number, vz: number, outIdx: number, colIdx: number) => {
              const dx = (vx - tr.cx) * shrink;
              const dz = (vz - tr.cz) * shrink;
              const proj = dx * tr.rx + dz * tr.rz;
              const wy = yDrop + proj * sinT;
              const wx = tr.cx + dx - tr.rx * proj * (1 - cosT);
              const wz = tr.cz + dz - tr.rz * proj * (1 - cosT);
              fp[outIdx] = wx;
              fp[outIdx + 1] = wy;
              fp[outIdx + 2] = wz;
              fc[colIdx] = cr;
              fc[colIdx + 1] = cg;
              fc[colIdx + 2] = cb;
            };

            const baseF = t * 9;
            transformVert(tr.x0, tr.z0, baseF, baseF);
            transformVert(tr.x1, tr.z1, baseF + 3, baseF + 3);
            transformVert(tr.x2, tr.z2, baseF + 6, baseF + 6);

            const baseE = t * 18;
            ep[baseE] = fp[baseF]; ep[baseE + 1] = fp[baseF + 1] + 0.008; ep[baseE + 2] = fp[baseF + 2];
            ep[baseE + 3] = fp[baseF + 3]; ep[baseE + 4] = fp[baseF + 4] + 0.008; ep[baseE + 5] = fp[baseF + 5];

            ep[baseE + 6] = fp[baseF + 3]; ep[baseE + 7] = fp[baseF + 4] + 0.008; ep[baseE + 8] = fp[baseF + 5];
            ep[baseE + 9] = fp[baseF + 6]; ep[baseE + 10] = fp[baseF + 7] + 0.008; ep[baseE + 11] = fp[baseF + 8];

            ep[baseE + 12] = fp[baseF + 6]; ep[baseE + 13] = fp[baseF + 7] + 0.008; ep[baseE + 14] = fp[baseF + 8];
            ep[baseE + 15] = fp[baseF]; ep[baseE + 16] = fp[baseF + 1] + 0.008; ep[baseE + 17] = fp[baseF + 2];
          }

          const fGeo = slot.fillMesh.geometry;
          fGeo.setDrawRange(0, slot.triCount * 3);
          (fGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
          (fGeo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;

          const eGeo = slot.edgeMesh.geometry;
          eGeo.setDrawRange(0, slot.triCount * 6);
          (eGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
        }

        slot.fillMesh.visible = true;
        slot.edgeMesh.visible = true;
      } else if (z.kind === 'prism_node') {
        if (!this.isWorldVisible(z.x, z.z, z.radius + 3.0, PRISM_SPAWN_HEIGHT + 3)) continue;
        const age = Math.max(0, z.maxLife - z.life);
        const flash = z.prismFlash ?? 0;
        const descent = 1 - Math.pow(1 - Math.min(1, age), 3);
        const posY = z.sourceY ?? THREE.MathUtils.lerp(PRISM_SPAWN_HEIGHT, PRISM_HOVER_HEIGHT, descent);
        const pScale = (1.22 + flash * 0.34) * (1 - THREE.MathUtils.smoothstep(age, 3.85, 4.1));
        const tipY = Math.max(1.2, posY - 1.24 * pScale);

        // 1. Upright Sculpted Optical Diamond Prism (Phases 0, 1, 2: age < 4.1s)
        if (age < 4.1 && posY > 0 && prismNodeIdx < 24) {
          _pos.set(z.x, posY, z.z);
          _euler.set(0, z.spin ?? engine.elapsedSec * 4.0, 0);
          _quat.setFromEuler(_euler);
          _scale.setScalar(pScale);
          _mat4.compose(_pos, _quat, _scale);
          this.prismNodePool.main.setMatrixAt(prismNodeIdx, _mat4);
          this.prismNodePool.outline.setMatrixAt(prismNodeIdx, _mat4);
          prismNodeIdx++;

          if (flash > 0.25 && flareIdx < MAX_FLARES) {
            _pos.set(z.x, tipY, z.z);
            _quat.identity();
            _scale.setScalar(pScale * (0.75 + flash * 1.1));
            _mat4.compose(_pos, _quat, _scale);
            this.beamFlarePool.setMatrixAt(flareIdx, _mat4);
            _color.setRGB(0.85, 0.96, 1.0);
            this.beamFlarePool.setColorAt(flareIdx++, _color);
          }
        }

        // 2. Thin Vertical Optical Targeting Ray & Shrinking Diamond Ground Reticle (age < 3.0s)
        if (age < 3.0) {
          const groundY = 0.05;
          const guideHeight = Math.max(0.2, tipY - groundY);
          if (prismGuideIdx < 24) {
            const width = 0.095 + 0.055 * THREE.MathUtils.smoothstep(age, 1.0, 3.0);
            _pos.set(z.x, groundY + guideHeight * 0.5, z.z);
            _quat.identity();
            _scale.set(width, guideHeight, width);
            _mat4.compose(_pos, _quat, _scale);
            this.prismGuidePool.setMatrixAt(prismGuideIdx, _mat4);
            this.prismGuidePool.setColorAt(prismGuideIdx++, _color.setRGB(age, 0, 0));
          }
          if (prismHaloIdx < 24) {
            const lockFrac = THREE.MathUtils.clamp(age / 3.0, 0, 1);
            const haloRad = z.radius * (1.24 - 0.57 * THREE.MathUtils.smoothstep(age, 0.15, 3.0));
            _pos.set(z.x, 0.075, z.z);
            _euler.set(0, (z.spin ?? engine.elapsedSec) * 0.35, 0);
            _quat.setFromEuler(_euler);
            _scale.setScalar(haloRad);
            _mat4.compose(_pos, _quat, _scale);
            this.prismHaloPool.setMatrixAt(prismHaloIdx, _mat4);
            _color.setHex(lockFrac > 0.78 ? 0x38bdf8 : 0x0e0e10);
            this.prismHaloPool.setColorAt(prismHaloIdx++, _color);
          }
        }

        // 3. Straight Optical Spectral Laser Pillar: travels from prism to floor over 100ms (3.0..3.1s), then strikes floor (3.1..4.1s)
        if (age >= 3.0 && age < 4.1 && prismBifrostIdx < 16) {
          const travelT = THREE.MathUtils.clamp((age - 3.0) / 0.1, 0, 1);
          const beamTop = Math.max(tipY + 0.1, posY);
          const beamBottom = THREE.MathUtils.lerp(tipY, 0.04, travelT);
          const beamH = Math.max(0.25, beamTop - beamBottom);
          const beamRadius = z.radius * 0.98 * 0.67;
          const tipH = THREE.MathUtils.clamp((tipY - beamBottom) / beamH, 0.38, 0.96);
          const colAge = THREE.MathUtils.clamp((age - 3.0) / 1.1, 0, 1);
          const groundHit = age >= 3.1 ? 1.0 : 0.0;
          _pos.set(z.x, beamBottom + beamH * 0.5, z.z);
          _quat.identity();
          _scale.set(beamRadius, beamH, beamRadius);
          _mat4.compose(_pos, _quat, _scale);
          this.prismBifrostPool.setMatrixAt(prismBifrostIdx, _mat4);
          _color.setRGB(colAge, tipH, groundHit);
          this.prismBifrostPool.setColorAt(prismBifrostIdx++, _color);

          // Ground impact flare triggers only once the laser touches the arena floor (age >= 3.1s)
          if (age >= 3.1 && flareIdx < MAX_FLARES) {
            _pos.set(z.x, 0.09, z.z);
            _quat.identity();
            _scale.setScalar(beamRadius * (2.6 + 0.5 * Math.sin(engine.elapsedSec * 28)));
            _mat4.compose(_pos, _quat, _scale);
            this.beamFlarePool.setMatrixAt(flareIdx, _mat4);
            _color.setRGB(1.0, 0.96, 0.88);
            this.beamFlarePool.setColorAt(flareIdx++, _color);
          }
        }

        // 4. Subtle darkened ground mark once the beam reaches the floor (3.1 <= age < 8.1)
        if (age >= 3.1 && age < 8.1 && prismScorchIdx < 24) {
          const fadeRatio = age < 4.1 ? 1.0 : Math.max(0, (8.1 - age) / 4.0);
          const impactFlash = age < 4.1 ? 1.0 : Math.max(0, 1.0 - (age - 4.1) / 1.35);
          _pos.set(z.x, 0.052 + (z.id % 4) * 0.002, z.z);
          _euler.set(0, ((z.id * 1.618) % 1) * Math.PI * 2, 0);
          _quat.setFromEuler(_euler);
          const scorchScale = z.radius * 2.25;
          _scale.set(scorchScale, 1, scorchScale);
          _mat4.compose(_pos, _quat, _scale);
          this.prismScorchPool.setMatrixAt(prismScorchIdx, _mat4);
          _color.setRGB(fadeRatio, impactFlash, ((z.id * 29) % 97) / 100);
          this.prismScorchPool.setColorAt(prismScorchIdx++, _color);
        }
      } else if (z.kind === 'mortar_crater' && craterIdx < 24) {
        if (!this.isWorldVisible(z.x, z.z, 5.0 * z.radius + 0.5, 0.5)) continue;
        const lifeRatio = Math.max(0.05, Math.min(1, z.life / Math.max(0.01, z.maxLife)));
        const age = Math.max(0, z.maxLife - z.life);
        const snap = Math.min(1, age / 0.12);
        const flash = Math.max(0, 1 - age / 0.48);
        _pos.set(z.x, 0.052 + (z.id % 4) * 0.003, z.z);
        _euler.set(0, ((z.id * 1.618) % 1) * Math.PI * 2, 0);
        _quat.setFromEuler(_euler);
        const rad = 5.0 * z.radius * (0.62 + 0.38 * snap);
        _scale.set(rad, 1, rad);
        _mat4.compose(_pos, _quat, _scale);
        this.craterPool.setMatrixAt(craterIdx, _mat4);
        _color.setRGB(lifeRatio, flash, ((z.id * 23) % 46) / 100);
        this.craterPool.setColorAt(craterIdx++, _color);
      } else if (z.kind === 'mortar_barrier' && barrierIdx < 48) {
        const wallScale = (z.width ?? 1.0) * 2.8;
        const crackMaxRadius = (z.variant === 'mortar_citadel' ? 31.0 : 27.0) * (z.width ?? 1.0);
        if (
          !this.isWorldVisible(
            z.x,
            z.z,
            Math.max(4.2, crackMaxRadius * 0.55),
            Math.max(4.8, 3.0 * wallScale + 0.8)
          )
        ) {
          continue;
        }
        const sinkRatio = Math.min(1, z.life / 0.46);
        const sinkEase = (1 - sinkRatio) * (1 - sinkRatio);
        const age = Math.max(0, z.maxLife - z.life);
        const wallYaw = z.dirAngle ?? 0;
        // Slight crisp settle punch on impact, then rock-solid vertical wall until sinking full-size through the floor
        const slamSquash = age < 0.14 ? 1 - Math.sin((age / 0.14) * Math.PI) * 0.08 : 1;
        const restY = 1.52 * wallScale * slamSquash;
        const sunkY = -1.62 * wallScale;
        _pos.set(z.x, THREE.MathUtils.lerp(restY, sunkY, sinkEase), z.z);
        _euler.set(0, wallYaw, 0);
        _quat.setFromEuler(_euler);
        _scale.set(wallScale, wallScale * slamSquash, wallScale);
        _mat4.compose(_pos, _quat, _scale);
        this.barrierPool.main.setMatrixAt(barrierIdx, _mat4);
        this.barrierPool.outline.setMatrixAt(barrierIdx, _mat4);
        barrierIdx++;

        // Purely visual radial ground fractures around the base of the planted monolith wall
        if (monolithCrackIdx < 64) {
          const crackSnap = Math.min(1, age / 0.14);
          const crackRadius = crackMaxRadius * (0.45 + 0.55 * crackSnap);
          const impactFlash = Math.max(0, 1 - age / 0.55);
          _pos.set(z.x, 0.055 + (z.id % 5) * 0.003, z.z);
          _euler.set(0, wallYaw + (z.id % 7) * 0.37, 0);
          _quat.setFromEuler(_euler);
          _scale.set(crackRadius, 1, crackRadius);
          _mat4.compose(_pos, _quat, _scale);
          this.monolithCrackPool.setMatrixAt(monolithCrackIdx, _mat4);
          _color.setRGB(sinkRatio, impactFlash, ((z.id * 17) % 46) / 100);
          this.monolithCrackPool.setColorAt(monolithCrackIdx, _color);
          monolithCrackIdx++;
        }
      } else if (z.kind === 'pylon_wall' && beamInnerIdx < MAX_BEAMS) {
        const wallLen = Math.hypot(z.tx - z.x, z.tz - z.z) || 1;
        if (!this.isWorldVisible((z.x + z.tx) * 0.5, (z.z + z.tz) * 0.5, wallLen * 0.5 + 1.5, 2.5)) {
          continue;
        }
        this.setBeamTransform(this.beamInnerPool, beamInnerIdx, z.x, z.z, z.tx, z.tz, 1.25, 1.4, 1.4);
        _color.setRGB(1.0, Math.min(0.22, Math.max(0.04, 0.65 / wallLen)), 1.0);
        this.beamInnerPool.setColorAt(beamInnerIdx++, _color);
      } else if (z.kind === 'tesla_wire' && arcIdx < MAX_ARCS) {
        const wireHalf = Math.hypot(z.tx - z.x, z.tz - z.z) * 0.5 + 1.5;
        if (!this.isWorldVisible((z.x + z.tx) * 0.5, (z.z + z.tz) * 0.5, wireHalf, 2.0)) continue;
        this.setBeamTransform(this.arcPool, arcIdx, z.x, z.z, z.tx, z.tz, 1.35);
        _color.setRGB(((z.id * 17) % 100) / 100, 1, 1);
        this.arcPool.setColorAt(arcIdx++, _color);
      } else if (z.kind === 'enemy_laser_telegraph' && teleIdx < MAX_BEAMS) {
        const segHalf = Math.hypot(z.tx - z.x, z.tz - z.z) * 0.5 + 2.0;
        if (!this.isWorldVisible((z.x + z.tx) * 0.5, (z.z + z.tz) * 0.5, segHalf, 2.5)) continue;
        const lockWindow = z.lockDuration ?? 1.0;
        const isLocked = z.life <= lockWindow;
        const rawCharge = 1 - Math.max(0, Math.min(1, z.life / Math.max(0.01, z.maxLife)));
        // Visual charge jumps cleanly into the locked crimson band (>= 0.74) during the full 1.0s aim-lock pause
        const charge = isLocked
          ? 0.76 + (1 - Math.max(0, z.life) / Math.max(0.01, lockWindow)) * 0.24
          : rawCharge * 0.65;
        // Widened bright readable telegraph projected at exact enemy emitter height (sourceY)
        const teleY = z.sourceY ?? 1.18;
        const teleW = (z.isAwakened ? 2.25 : 1.95) * (1.1 - charge * 0.14);
        this.setBeamTransform(this.telegraphPool, teleIdx, z.x, z.z, z.tx, z.tz, teleW, teleY, teleY);
        const patternCode =
          z.laserPattern === 'sweep'
            ? 0.5
            : z.laserPattern === 'burst_rail'
              ? 1.0
              : 0.0;
        const sweepDirCode = (z.beamAngularVel ?? z.sweepRate ?? 1) >= 0 ? 1.0 : 0.0;
        const fadeCode = 0.5 * THREE.MathUtils.smoothstep(z.maxLife - z.life, 0, Math.min(1, z.maxLife));
        _color.setRGB(charge, patternCode, sweepDirCode + fadeCode);
        this.telegraphPool.setColorAt(teleIdx, _color);
        teleIdx++;
        if (flareIdx < MAX_FLARES) {
          _pos.set(z.x, teleY, z.z);
          _quat.identity();
          _scale.setScalar(0.8 + charge * 0.95);
          _mat4.compose(_pos, _quat, _scale);
          this.beamFlarePool.setMatrixAt(flareIdx, _mat4);
          _color.setRGB(0.98, isLocked ? 0.12 : 0.52 - charge * 0.32, isLocked ? 0.2 : 0.14);
          this.beamFlarePool.setColorAt(flareIdx++, _color);
        }
      } else if (z.kind === 'boss_fracture_scar' && monolithCrackIdx < 64) {
        if (!this.isWorldVisible(z.x, z.z, z.radius + 1.5, 0.8)) continue;
        const age = Math.max(0, z.maxLife - z.life);
        const snap = Math.min(1, age / 0.11);
        const fade = Math.min(1, z.life / 1.4);
        const moltenFlash = Math.max(0, 1 - age / 1.35);
        const diameter = z.radius * 2.0 * (0.65 + 0.35 * snap);
        _pos.set(z.x, 0.058 + (z.id % 5) * 0.003, z.z);
        _euler.set(0, (z.id % 13) * 0.48, 0);
        _quat.setFromEuler(_euler);
        _scale.set(diameter, 1, diameter);
        _mat4.compose(_pos, _quat, _scale);
        this.monolithCrackPool.setMatrixAt(monolithCrackIdx, _mat4);
        // b >= 0.52 activates volcanic crimson-obsidian Boss Ground Fracture mode in createMonolithCrackMaterial!
        _color.setRGB(fade, moltenFlash, 0.52 + ((z.id * 19) % 46) / 100);
        this.monolithCrackPool.setColorAt(monolithCrackIdx, _color);
        monolithCrackIdx++;
      } else if (z.kind === 'boss_slam_telegraph' && slamTeleIdx < 64) {
        if (!this.isWorldVisible(z.x, z.z, z.radius + 1.2, 0.8)) continue;
        const prog = Math.max(0, Math.min(1, 1 - z.life / Math.max(0.01, z.maxLife)));
        const innerRatio =
          z.innerSafeRadius && z.innerSafeRadius > 0
            ? Math.min(0.9, z.innerSafeRadius / Math.max(0.1, z.radius))
            : 0.0;
        _pos.set(z.x, 0.075 + (z.id % 4) * 0.004, z.z);
        _quat.identity();
        _scale.setScalar(z.radius);
        _mat4.compose(_pos, _quat, _scale);
        this.slamTelegraphPool.setMatrixAt(slamTeleIdx, _mat4);
        const fadeCode = 0.5 * THREE.MathUtils.smoothstep(z.maxLife - z.life, 0, Math.min(1, z.maxLife));
        _color.setRGB(prog, innerRatio, (z.isDevastating ? 1 : 0) + fadeCode);
        this.slamTelegraphPool.setColorAt(slamTeleIdx++, _color);
      } else if (z.kind === 'boss_cleave_telegraph' && teleIdx < MAX_BEAMS) {
        const segHalf = Math.hypot(z.tx - z.x, z.tz - z.z) * 0.5 + 2.0;
        if (!this.isWorldVisible((z.x + z.tx) * 0.5, (z.z + z.tz) * 0.5, segHalf, 1.5)) continue;
        const charge = 0.6 + (1 - Math.max(0, Math.min(1, z.life / Math.max(0.01, z.maxLife)))) * 0.4;
        const cleaveW = (z.width ?? 3.4) * (z.isDevastating ? 1.14 : 1.05);
        this.setBeamTransform(this.telegraphPool, teleIdx, z.x, z.z, z.tx, z.tz, cleaveW, 0.16, 0.16);
        const fadeCode = 0.5 * THREE.MathUtils.smoothstep(z.maxLife - z.life, 0, Math.min(1, z.maxLife));
        _color.setRGB(charge, 0.0, 1 + fadeCode);
        this.telegraphPool.setColorAt(teleIdx++, _color);
      } else if (z.kind === 'boss_pull_well' && slamTeleIdx < 64) {
        if (!this.isWorldVisible(z.x, z.z, z.radius + 1.0, 0.8)) continue;
        const isPush = (z.pullStrength ?? 1) < 0;
        _pos.set(z.x, 0.06, z.z);
        _quat.identity();
        _scale.setScalar(z.radius);
        _mat4.compose(_pos, _quat, _scale);
        this.slamTelegraphPool.setMatrixAt(slamTeleIdx, _mat4);
        const fadeCode = 0.5 * THREE.MathUtils.smoothstep(z.maxLife - z.life, 0, Math.min(1, z.maxLife));
        _color.setRGB(0.5, 0.0, (isPush ? 3 : 2) + fadeCode);
        this.slamTelegraphPool.setColorAt(slamTeleIdx++, _color);
      } else if (z.kind === 'boss_pillar_obstacle' && barrierIdx < 48) {
        if (!this.isWorldVisible(z.x, z.z, 2.5, 4.5)) continue;
        const rise = Math.min(1, (z.maxLife - z.life) / 0.35);
        const fade = Math.min(1, z.life / 0.35);
        const hScale = Math.min(rise, fade);
        _pos.set(z.x, 1.9 * hScale, z.z);
        _quat.identity();
        _scale.set(1.18, 1.18 * hScale, 1.55);
        _mat4.compose(_pos, _quat, _scale);
        this.barrierPool.main.setMatrixAt(barrierIdx, _mat4);
        this.barrierPool.outline.setMatrixAt(barrierIdx, _mat4);
        barrierIdx++;
      } else if (z.kind === 'healer_aurora_pulse') {
        // Rendered below in auroraPulsePool
      }
    }
    // 1. Early ground impact warning rings during pre-launch lobChargeTimer (visible BEFORE the mortar even fires!)
    for (let ei = 0; ei < engine.enemies.length && slamTeleIdx < 64; ei++) {
      const e = engine.enemies[ei];
      if (!e.lobChargeTimer || e.lobChargeTimer <= 0 || e.lobWarnX === undefined || e.lobWarnZ === undefined) {
        continue;
      }
      const aoeR = e.lobWarnRadius ?? 2.25;
      if (!this.isWorldVisible(e.lobWarnX, e.lobWarnZ, aoeR + 1.0, 0.8)) continue;
      const chargeProg = 1 - Math.max(0, Math.min(1, e.lobChargeTimer / Math.max(0.1, e.lobChargeMax ?? 1.15)));
      _pos.set(e.lobWarnX, 0.082 + (e.id % 4) * 0.004, e.lobWarnZ);
      _quat.identity();
      _scale.setScalar(aoeR);
      _mat4.compose(_pos, _quat, _scale);
      this.slamTelegraphPool.setMatrixAt(slamTeleIdx, _mat4);
      // Mode 4.0 = high-visibility crimson mortar landing zone; fade = 2 * fract(4.48) = 0.96!
      _color.setRGB(chargeProg * 0.32, 0.0, 4.48);
      this.slamTelegraphPool.setColorAt(slamTeleIdx++, _color);
    }
    // 2. High-visibility crimson warning impact rings for active enemy_lob parabolic artillery shells!
    for (let pi = 0; pi < engine.projectiles.length && slamTeleIdx < 64; pi++) {
      const pr = engine.projectiles[pi];
      if (pr.kind !== 'enemy_lob' || pr.targetX === undefined || pr.targetZ === undefined) continue;
      const aoeR = pr.aoeRadius ?? 2.3;
      if (!this.isWorldVisible(pr.targetX, pr.targetZ, aoeR + 1.0, 0.8)) continue;
      const prog = Math.max(0, Math.min(1, 1 - pr.life / Math.max(0.05, pr.maxLife)));
      _pos.set(pr.targetX, 0.084 + (pr.id % 4) * 0.004, pr.targetZ);
      _quat.identity();
      _scale.setScalar(aoeR);
      _mat4.compose(_pos, _quat, _scale);
      this.slamTelegraphPool.setMatrixAt(slamTeleIdx, _mat4);
      // Mode 4.0 + fade 0.98 (4.49) — fixes the old fract(1.0)=0 invisibility bug!
      _color.setRGB(0.32 + prog * 0.68, 0.0, 4.49);
      this.slamTelegraphPool.setColorAt(slamTeleIdx++, _color);
    }

    // 3. Tetra Archer 2s dashed laser aim beam (pale -> intense crimson) + Arena Elite signature VFX pools!
    let forcefieldIdx = 0;
    let teslaZoneIdx = 0;
    let electricOrbIdx = 0;
    for (let ei = 0; ei < engine.enemies.length; ei++) {
      const e = engine.enemies[ei];
      if (e.hp <= 0) continue;

      if (
        e.kind === 'tetra_archer' &&
        e.orbChargeTimer &&
        e.orbChargeTimer > 0 &&
        teleIdx < MAX_BEAMS
      ) {
        const ax = e.aimTargetX ?? engine.playerX;
        const az = e.aimTargetZ ?? engine.playerZ;
        const ang = Math.atan2(az - e.z, ax - e.x);
        const len = 34;
        const muzzle = e.radius + 0.4;
        const sx = e.x + Math.cos(ang) * muzzle;
        const sz = e.z + Math.sin(ang) * muzzle;
        const tx = sx + Math.cos(ang) * len;
        const tz = sz + Math.sin(ang) * len;
        const charge = 1 - Math.max(0, Math.min(1, e.orbChargeTimer / Math.max(0.1, e.orbChargeMax ?? 2.0)));
        const emitY = e.radius * 1.25 * 1.16;
        this.setBeamTransform(this.telegraphPool, teleIdx, sx, sz, tx, tz, 0.88, emitY, emitY);
        // patternCode = 0.15 activates the pale -> intense crimson dashed arrow sightline shader!
        _color.setRGB(charge, 0.15, 0.49);
        this.telegraphPool.setColorAt(teleIdx++, _color);
      } else if (e.kind === 'tetra_laser' && electricOrbIdx < 32) {
        if (this.isWorldVisible(e.x, e.z, 2.5, 3.5)) {
          const s = e.radius * 1.25 * Math.min(1, e.spawnAnim / 0.3);
          const yBob = 1.16 * s + Math.sin(engine.elapsedSec * 2.6 + e.id) * 0.09;
          const jitter = 0.88 + 0.24 * Math.sin(engine.elapsedSec * 24.0 + e.id * 3.1);
          _pos.set(e.x, yBob, e.z);
          _euler.set(engine.elapsedSec * 6.0, engine.elapsedSec * 8.5, 0);
          _quat.setFromEuler(_euler);
          _scale.setScalar(s * jitter);
          _mat4.compose(_pos, _quat, _scale);
          this.eliteElectricOrbPool.setMatrixAt(electricOrbIdx, _mat4);
          _color.setHex(Math.sin(engine.elapsedSec * 28.0 + e.id) > 0 ? 0xfef2f2 : 0xef4444);
          this.eliteElectricOrbPool.setColorAt(electricOrbIdx++, _color);
        }
      } else if (
        e.kind === 'octa_shielder' &&
        (e.forcefieldHp ?? 0) > 0 &&
        (e.forcefieldBrokenTimer ?? 0) <= 0 &&
        forcefieldIdx < 16
      ) {
        const effR = engine.getEffectiveForcefieldRadius(e);
        if (this.isWorldVisible(e.x, e.z, effR + 1.2, effR + 2.0)) {
          const hpRatio = Math.max(0, Math.min(1, (e.forcefieldHp ?? 0) / Math.max(1, e.forcefieldMaxHp ?? 1000)));
          const flash = Math.max(0, Math.min(1, (e.forcefieldFlashTimer ?? 0) / 0.14));
          const regrowWeak = (e.forcefieldRegrowTimer ?? 0) > 0 ? (e.forcefieldRegrowTimer ?? 0) / 10.0 : 0;
          _pos.set(e.x, Math.max(0.85, effR * 0.36), e.z);
          _euler.set(0, engine.elapsedSec * 0.42 + e.id, 0);
          _quat.setFromEuler(_euler);
          _scale.set(effR, effR * 0.72, effR);
          _mat4.compose(_pos, _quat, _scale);
          this.forcefieldDomePool.setMatrixAt(forcefieldIdx, _mat4);
          _color.setRGB(hpRatio, flash, regrowWeak);
          this.forcefieldDomePool.setColorAt(forcefieldIdx++, _color);
        }
      } else if (e.kind === 'pylon_tesla' && teslaZoneIdx < 24) {
        if (this.isWorldVisible(e.x, e.z, 5.8, 1.0)) {
          _pos.set(e.x, 0.072 + (e.id % 4) * 0.003, e.z);
          _quat.identity();
          _scale.setScalar(5.0);
          _mat4.compose(_pos, _quat, _scale);
          this.teslaZonePool.setMatrixAt(teslaZoneIdx, _mat4);
          _color.setRGB(e.teslaZapping ? 1.0 : 0.0, ((e.id * 37) % 100) / 100, 0.0);
          this.teslaZonePool.setColorAt(teslaZoneIdx++, _color);
        }
      }
    }

    // 4. Torus Healer Aurora Borealis translucent expanding heal waves (10 m radius)
    let auroraIdx = 0;
    for (let zi = 0; zi < engine.zones.length && auroraIdx < 16; zi++) {
      const z = engine.zones[zi];
      if (z.kind !== 'healer_aurora_pulse') continue;
      if (!this.isWorldVisible(z.x, z.z, z.radius + 1.0, 4.0)) continue;
      const prog = Math.max(0, Math.min(1, 1 - z.life / Math.max(0.05, z.maxLife)));
      const curR = 1.2 + (z.radius - 1.2) * (1 - Math.pow(1 - prog, 2.2));
      _pos.set(z.x, 0.05, z.z);
      _euler.set(0, engine.elapsedSec * 0.8 + z.id, 0);
      _quat.setFromEuler(_euler);
      _scale.set(curR, 0.75 + prog * 0.55, curR);
      _mat4.compose(_pos, _quat, _scale);
      this.auroraPulsePool.setMatrixAt(auroraIdx, _mat4);
      _color.setRGB(prog, 0.0, 0.0);
      this.auroraPulsePool.setColorAt(auroraIdx++, _color);
    }
    this.syncInstancedMesh(this.forcefieldDomePool, forcefieldIdx, true);
    this.syncInstancedMesh(this.auroraPulsePool, auroraIdx, true);
    this.syncInstancedMesh(this.teslaZonePool, teslaZoneIdx, true);
    this.syncInstancedMesh(this.eliteElectricOrbPool, electricOrbIdx, true);

    // 5. Hourglass Sanctum: Chrono Dilation Clock Dials, Past Echo 2.0s Holograms & 1-5 Orbital Charge Crystals
    let chronoDialIdx = 0;
    for (let zi = 0; zi < engine.zones.length && chronoDialIdx < 24; zi++) {
      const z = engine.zones[zi];
      if (z.kind !== 'chrono_dilation') continue;
      if (!this.isWorldVisible(z.x, z.z, z.radius + 1.0, 1.5)) continue;
      const lifeRatio = Math.max(0, Math.min(1, z.life / Math.max(0.05, z.maxLife)));
      _pos.set(z.x, 0.075 + (z.id % 5) * 0.003, z.z);
      _quat.identity();
      _scale.setScalar(z.radius);
      _mat4.compose(_pos, _quat, _scale);
      this.chronoDialPool.setMatrixAt(chronoDialIdx, _mat4);
      _color.setRGB(lifeRatio, ((z.id * 29) % 100) / 100, 0.0);
      this.chronoDialPool.setColorAt(chronoDialIdx++, _color);
    }

    let echoIdx = 0;
    let chargePipIdx = 0;
    for (let ei = 0; ei < engine.enemies.length; ei++) {
      const e = engine.enemies[ei];
      if (e.hp <= 0) continue;

      // Past Echo 2.0s delayed translucent spectral silhouette
      if (
        e.echoActive &&
        e.echoGhostX !== undefined &&
        e.echoGhostZ !== undefined &&
        echoIdx < 16 &&
        this.isWorldVisible(e.echoGhostX, e.echoGhostZ, 3.0, 4.0)
      ) {
        const es = e.radius * (e.isBoss ? 0.85 : 1.15);
        _pos.set(e.echoGhostX, 1.35 * es + Math.sin(engine.elapsedSec * 4.0 + e.id) * 0.14, e.echoGhostZ);
        _euler.set(0, e.echoGhostRotY ?? e.rotY, 0);
        _quat.setFromEuler(_euler);
        _scale.setScalar(es);
        _mat4.compose(_pos, _quat, _scale);
        this.temporalEchoPool.setMatrixAt(echoIdx, _mat4);
        _color.setHex(Math.sin(engine.elapsedSec * 9.0 + e.id) > 0 ? 0x38bdf8 : 0xfde68a);
        this.temporalEchoPool.setColorAt(echoIdx++, _color);
      }

      // 1-5 orbiting crystalline charge pips (color-coded by remaining temporal power charges!)
      if (e.temporalPowers && e.temporalPowers.length > 0 && chargePipIdx < 64) {
        if (!this.isWorldVisible(e.x, e.z, 3.5, 5.0)) continue;
        const primaryPower = e.temporalPowers[0];
        const remainingCharges = Math.max(
          e.rewindCharges ?? 0,
          e.dashCharges ?? 0,
          e.phaseDodgeCharges ?? 0,
          e.dilationCharges ?? 0
        );
        const pipCount = Math.min(5, remainingCharges > 0 ? remainingCharges : e.temporalPowers.length);
        const pipHex =
          primaryPower === 'rewind'
            ? 0xfbbf24
            : primaryPower === 'temporal_dash'
              ? 0xf97316
              : primaryPower === 'phase_dodge'
                ? 0x38bdf8
                : primaryPower === 'dilation_bubble'
                  ? 0xc084fc
                  : primaryPower === 'past_echo'
                    ? 0x2dd4bf
                    : 0xfb7185;
        const crownY = (e.isBoss ? 5.9 : e.radius * 2.55) + Math.sin(engine.elapsedSec * 3.0 + e.id) * 0.12;
        const orbitR = e.isBoss ? 2.15 : e.radius * 1.12;
        for (let cp = 0; cp < pipCount && chargePipIdx < 64; cp++) {
          const pAng = engine.elapsedSec * 2.2 + e.id * 0.7 + (cp / Math.max(1, pipCount)) * Math.PI * 2;
          _pos.set(
            e.x + Math.cos(pAng) * orbitR,
            crownY + Math.sin(engine.elapsedSec * 4.5 + cp) * 0.1,
            e.z + Math.sin(pAng) * orbitR
          );
          _euler.set(0, pAng * 1.5, 0);
          _quat.setFromEuler(_euler);
          _scale.setScalar(e.isBoss ? 1.45 : 1.0);
          _mat4.compose(_pos, _quat, _scale);
          this.temporalChargePipPool.setMatrixAt(chargePipIdx, _mat4);
          _color.setHex(cp < e.temporalPowers.length && cp > 0 ? 0xf8fafc : pipHex);
          this.temporalChargePipPool.setColorAt(chargePipIdx++, _color);
        }
      }
    }
    this.syncInstancedMesh(this.chronoDialPool, chronoDialIdx, true);
    this.syncInstancedMesh(this.temporalEchoPool, echoIdx, true);
    this.syncInstancedMesh(this.temporalChargePipPool, chargePipIdx, true);
    // Friendly player-tinted impact target ring under falling Monolith (mortar) shells — distinct from enemy red slam rings!
    let mortarTeleIdx = 0;
    if (mortarDropCount > 0) {
      this._atmoColorA.setHex(engine.config.energyHex);
      this._atmoColorB.setHex(0xf8fafc);
      this.mortarTelegraphMat.color.copy(this._atmoColorA).lerp(this._atmoColorB, 0.45);
    }
    for (let m = 0; m < mortarDropCount && mortarTeleIdx < 24; m++) {
      const ds = this._mortarDropShadows[m];
      _pos.set(ds.x, 0.07, ds.z);
      _quat.identity();
      _scale.setScalar(ds.radius * (0.35 + ds.prog * 0.65));
      _mat4.compose(_pos, _quat, _scale);
      this.mortarTelegraphPool.setMatrixAt(mortarTeleIdx++, _mat4);
    }

    // Render Donut center charge starburst flares (horizontal XZ flareGeo -> _quat.identity()!)
    for (let d = 0; d < donutFlareCount && flareIdx < MAX_FLARES; d++) {
      const df = this._donutChargeFlares[d];
      _pos.set(df.x, df.y, df.z);
      _quat.identity();
      _scale.setScalar(1.0 + df.charge * 1.9);
      _mat4.compose(_pos, _quat, _scale);
      this.beamFlarePool.setMatrixAt(flareIdx, _mat4);
      _color.setRGB(0.96, 0.18, 0.34);
      this.beamFlarePool.setColorAt(flareIdx++, _color);
    }

    // Blazing pure-white 3D crystalline spikes erupting radially out of the Tesseract during 0 HP spasm & detonation!
    let spikeIdx = 0;
    if (engine.deathPhase === 'spasm' || engine.deathPhase === 'flash') {
      const isSpasm = engine.deathPhase === 'spasm';
      const phaseT = isSpasm
        ? Math.min(1, Math.max(0, (engine.deathTimer - 0.55) / 0.8))
        : Math.min(1, Math.max(0, ((engine.deathTimer - 1.35) * 0.5) / 0.55));
      const totalSpikes = isSpasm ? Math.min(28, 6 + Math.floor(phaseT * 24)) : 28;
      for (let sp = 0; sp < totalSpikes && spikeIdx < 32; sp++) {
        // Golden-angle Fibonacci 3D sphere distribution for dramatic omnidirectional star-burst
        const phi = Math.acos(1 - (2 * (sp + 0.5)) / 28);
        const theta = sp * 2.3999632 + vfxTime * (isSpasm ? 1.8 : 0.4);
        const dx = Math.sin(phi) * Math.cos(theta);
        const dy = Math.abs(Math.cos(phi)) * 0.85 + 0.12; // Bias slightly upward so spikes soar dramatically above floor
        const dz = Math.sin(phi) * Math.sin(theta);
        const dLen = Math.hypot(dx, dy, dz) || 1;
        _dir.set(dx / dLen, dy / dLen, dz / dLen);
        _quat.setFromUnitVectors(_up, _dir);

        const stagger = (sp % 5) * 0.08;
        const localT = Math.max(0, Math.min(1, (phaseT - stagger * (isSpasm ? 1 : 0)) / (1 - stagger * (isSpasm ? 1 : 0) + 0.01)));
        const pulse = 0.82 + 0.24 * Math.sin(vfxTime * 22 + sp * 1.9);
        const spikeLen = isSpasm
          ? (1.2 + Math.pow(localT, 1.35) * 8.2) * pulse
          : (9.5 + phaseT * 22.0) * (1 - phaseT * 0.65);
        const spikeWidth = isSpasm
          ? (0.55 + localT * 0.95)
          : Math.max(0.05, 1.55 * (1 - phaseT));

        if (spikeLen > 0.2 && spikeWidth > 0.06) {
          const offsetOut = isSpasm ? 0.15 : phaseT * 3.5;
          _pos.set(
            engine.playerX + _dir.x * offsetOut,
            1.28 + _dir.y * offsetOut,
            engine.playerZ + _dir.z * offsetOut
          );
          _scale.set(spikeWidth, spikeLen, spikeWidth);
          _mat4.compose(_pos, _quat, _scale);
          this.deathSpikePool.setMatrixAt(spikeIdx++, _mat4);
        }
      }
    }
    this.syncInstancedMesh(this.deathSpikePool, spikeIdx);

    // Tesseract 0 HP death overcharge core flare during freeze & spasm
    if (
      (engine.deathPhase === 'freeze' || engine.deathPhase === 'spasm') &&
      flareIdx < MAX_FLARES
    ) {
      const coreScale =
        engine.deathPhase === 'freeze'
          ? 1.4 + Math.min(1, engine.deathTimer / 0.55) * 2.2
          : 3.6 + Math.min(1, (engine.deathTimer - 0.55) / 0.8) * 6.5;
      _pos.set(engine.playerX, 1.32, engine.playerZ);
      _quat.identity();
      _scale.setScalar(coreScale);
      _mat4.compose(_pos, _quat, _scale);
      this.beamFlarePool.setMatrixAt(flareIdx, _mat4);
      _color.setRGB(1, 1, 1);
      this.beamFlarePool.setColorAt(flareIdx++, _color);
    }

    // Arc static charge buildup around Tesseract (< 0.25s before chain lightning discharge)
    if (engine.arcChargeTimer > 0 && engine.deathPhase === 'none') {
      const chargeProg = 1 - Math.max(0, Math.min(1, engine.arcChargeTimer / Math.max(0.01, engine.arcChargeMax)));
      if (flareIdx < MAX_FLARES) {
        _pos.set(engine.playerX, 1.32, engine.playerZ);
        _quat.identity();
        _scale.setScalar(1.3 + chargeProg * 2.2);
        _mat4.compose(_pos, _quat, _scale);
        this.beamFlarePool.setMatrixAt(flareIdx, _mat4);
        _color.setRGB(0.85, 0.94, 1.0);
        this.beamFlarePool.setColorAt(flareIdx++, _color);
      }
      for (let sp = 0; sp < 3 && arcIdx < MAX_ARCS; sp++) {
        const ang = engine.elapsedSec * 14 + (sp / 3) * Math.PI * 2;
        const rIn = 0.55;
        const rOut = 1.15 + chargeProg * 1.35;
        this.setBeamTransform(
          this.arcPool,
          arcIdx,
          engine.playerX + Math.cos(ang) * rIn,
          engine.playerZ + Math.sin(ang) * rIn,
          engine.playerX + Math.cos(ang + 0.5) * rOut,
          engine.playerZ + Math.sin(ang + 0.5) * rOut,
          0.95 + chargeProg * 0.55,
          1.28,
          1.05 + (sp % 2) * 0.45
        );
        _color.setRGB(((sp * 31 + Math.floor(engine.elapsedSec * 30)) % 100) / 100, 1, 1);
        this.arcPool.setColorAt(arcIdx++, _color);
      }
    }

    for (let t = 0; t < this.pylonPools.length; t++) {
      this.syncPoolCounts(this.pylonPools[t], pylonTierCounts[t]);
    }
    this.syncInstancedMesh(this.pylonOrbPool, pylonOrbIdx);
    this.syncInstancedMesh(this.whipScarGroundPool, whipScarIdx, true);
    this.syncInstancedMesh(this.whipScarLightPool, whipScarIdx, true);
    this.syncInstancedMesh(this.pendulumBreachGroundPool, pendulumBreachIdx, true);
    this.syncInstancedMesh(this.pendulumBreachSlashPool, pendulumBreachIdx, true);
    this.syncPoolCounts(this.vortexCorePool, vortexIdx);
    this.syncInstancedMesh(this.vortexRingPool, vortexRingIdx, true);
    this.syncInstancedMesh(this.craterPool, craterIdx, true);
    this.syncPoolCounts(this.barrierPool, barrierIdx);
    this.syncInstancedMesh(this.monolithCrackPool, monolithCrackIdx, true);
    this.syncInstancedMesh(this.telegraphPool, teleIdx, true);
    this.syncInstancedMesh(this.slamTelegraphPool, slamTeleIdx, true);
    this.syncInstancedMesh(this.mortarTelegraphPool, mortarTeleIdx);
    this.syncInstancedMesh(this.trailTilePool, 0, true);
    this.trailMetaAttr.needsUpdate = false;

    // Build and render continuous gapless mitered ribbons for Sillage dimensional rift chains
    for (let chainIdx = 0; chainIdx < 3; chainIdx++) {
      const zones = this.trailChainBuckets[chainIdx];
      if (!zones.length) continue;
      zones.sort((a, b) => a.id - b.id);

      const groundSlot = this.trailGroundRibbonSlots[chainIdx];
      const curtainSlot = this.trailCurtainRibbonSlots[chainIdx];
      const groundIndex = groundSlot.geo.getIndex()!;
      const curtainIndex = curtainSlot.geo.getIndex()!;
      let nodeCount = 0;
      let triCount = 0;
      let previousEndX = 0;
      let previousEndZ = 0;
      for (const zone of zones) {
        const halfLength = (zone.beamLen ?? 2.5) * 0.5;
        const x0 = zone.x0 ?? zone.x - zone.tx * halfLength;
        const z0 = zone.z0 ?? zone.z - zone.tz * halfLength;
        const x1 = zone.x1 ?? zone.x + zone.tx * halfLength;
        const z1 = zone.z1 ?? zone.z + zone.tz * halfLength;
        const age = Math.max(0, zone.maxLife - zone.life);
        const ratio = Math.max(0, Math.min(1, zone.life / zone.maxLife));
        const mode =
          zone.variant === 'trail_mirror'
            ? 4
            : zone.variant === 'trail_detonate'
              ? 3
              : zone.variant === 'trail_inferno'
                ? 2
                : zone.weaponBranch === 'trail_var_scorch'
                  ? 1
                  : 0;
        const phase = (zone.ribbonStep ?? zone.seqIndex ?? zone.id) / 24;
        const previous = nodeCount ? this.trailNodeBuffer[nodeCount - 1] : undefined;
        const joined = previous && Math.hypot(previousEndX - x0, previousEndZ - z0) < 0.03;
        if (nodeCount + 2 > this.trailNodeBuffer.length) break;
        const growth = THREE.MathUtils.smoothstep(age, 0, 0.22);
        if (joined) {
          previous.cap = 1 - growth;
        } else {
          const start = this.trailNodeBuffer[nodeCount++];
          start.x = x0; start.z = z0; start.age = age; start.lifeRatio = ratio;
          start.radius = zone.radius; start.mode = mode; start.pathU = phase; start.cap = -1;
        }
        const end = this.trailNodeBuffer[nodeCount++];
        end.x = THREE.MathUtils.lerp(x0, x1, growth);
        end.z = THREE.MathUtils.lerp(z0, z1, growth);
        end.age = age; end.lifeRatio = ratio;
        end.radius = zone.radius; end.mode = mode; end.pathU = phase + growth / 24; end.cap = 1;

        const v = (nodeCount - 2) * 2;
        for (const index of [groundIndex, curtainIndex]) {
          index.setX(triCount, v);
          index.setX(triCount + 1, v + 1);
          index.setX(triCount + 2, v + 2);
          index.setX(triCount + 3, v + 1);
          index.setX(triCount + 4, v + 3);
          index.setX(triCount + 5, v + 2);
        }
        previousEndX = x1;
        previousEndZ = z1;
        triCount += 6;
      }
      groundIndex.needsUpdate = curtainIndex.needsUpdate = true;

      const gPos = groundSlot.posAttr.array as Float32Array;
      const gUv = groundSlot.uvAttr.array as Float32Array;
      const gState = groundSlot.stateAttr.array as Float32Array;

      const cPos = curtainSlot.posAttr.array as Float32Array;
      const cUv = curtainSlot.uvAttr.array as Float32Array;
      const cState = curtainSlot.stateAttr.array as Float32Array;

      for (let i = 0; i < nodeCount; i++) {
        const cur = this.trailNodeBuffer[i];
        let tx = 0;
        let tz = 0;
        let miter = 1.0;

        if (cur.cap === -1) {
          const next = this.trailNodeBuffer[i + 1];
          const dx = next.x - cur.x;
          const dz = next.z - cur.z;
          const len = Math.hypot(dx, dz) || 1;
          tx = dx / len;
          tz = dz / len;
        } else if (cur.cap === 1) {
          const prev = this.trailNodeBuffer[i - 1];
          const dx = cur.x - prev.x;
          const dz = cur.z - prev.z;
          const len = Math.hypot(dx, dz) || 1;
          tx = dx / len;
          tz = dz / len;
        } else {
          const prev = this.trailNodeBuffer[i - 1];
          const next = this.trailNodeBuffer[i + 1];
          const d1x = cur.x - prev.x;
          const d1z = cur.z - prev.z;
          const len1 = Math.hypot(d1x, d1z) || 1;
          const t1x = d1x / len1;
          const t1z = d1z / len1;

          const d2x = next.x - cur.x;
          const d2z = next.z - cur.z;
          const len2 = Math.hypot(d2x, d2z) || 1;
          const t2x = d2x / len2;
          const t2z = d2z / len2;

          const avgX = t1x + t2x;
          const avgZ = t1z + t2z;
          const avgLen = Math.hypot(avgX, avgZ) || 1;
          tx = avgX / avgLen;
          tz = avgZ / avgLen;

          const dot = -tz * -t1z + tx * t1x;
          miter = Math.max(0.75, Math.min(1.4, 1.0 / Math.max(0.55, dot)));
        }

        const nx = -tz;
        const nz = tx;
        const halfW = Math.max(1.65, Math.min(2.6, cur.radius * 0.78)) * miter;
        // Anchor fracture cells to the step sequence, even as the tail expires.
        const vRatio = cur.pathU;

        const vL = i * 2;
        const vR = i * 2 + 1;

        // Ground Ribbon (horizontal plane at y = 0.082)
        gPos[vL * 3] = cur.x - nx * halfW;
        gPos[vL * 3 + 1] = 0.082;
        gPos[vL * 3 + 2] = cur.z - nz * halfW;
        gUv[vL * 2] = 0.0;
        gUv[vL * 2 + 1] = vRatio;
        gState[vL * 4] = cur.lifeRatio;
        gState[vL * 4 + 1] = cur.age;
        gState[vL * 4 + 2] = cur.mode;
        gState[vL * 4 + 3] = cur.cap;

        gPos[vR * 3] = cur.x + nx * halfW;
        gPos[vR * 3 + 1] = 0.082;
        gPos[vR * 3 + 2] = cur.z + nz * halfW;
        gUv[vR * 2] = 1.0;
        gUv[vR * 2 + 1] = vRatio;
        gState[vR * 4] = cur.lifeRatio;
        gState[vR * 4 + 1] = cur.age;
        gState[vR * 4 + 2] = cur.mode;
        gState[vR * 4 + 3] = cur.cap;

        // Curtain Ribbon (vertical dimensional rift spires rising into 3D space)
        cPos[vL * 3] = cur.x;
        cPos[vL * 3 + 1] = 0.065;
        cPos[vL * 3 + 2] = cur.z;
        cUv[vL * 2] = vRatio;
        cUv[vL * 2 + 1] = 0.0;
        cState[vL * 4] = cur.lifeRatio;
        cState[vL * 4 + 1] = cur.age;
        cState[vL * 4 + 2] = cur.mode;
        cState[vL * 4 + 3] = cur.cap;

        cPos[vR * 3] = cur.x;
        cPos[vR * 3 + 1] = 1.05;
        cPos[vR * 3 + 2] = cur.z;
        cUv[vR * 2] = vRatio;
        cUv[vR * 2 + 1] = 1.0;
        cState[vR * 4] = cur.lifeRatio;
        cState[vR * 4 + 1] = cur.age;
        cState[vR * 4 + 2] = cur.mode;
        cState[vR * 4 + 3] = cur.cap;
      }

      groundSlot.geo.setDrawRange(0, triCount);
      groundSlot.posAttr.needsUpdate = true;
      groundSlot.uvAttr.needsUpdate = true;
      groundSlot.stateAttr.needsUpdate = true;
      groundSlot.mesh.visible = true;

      curtainSlot.geo.setDrawRange(0, triCount);
      curtainSlot.posAttr.needsUpdate = true;
      curtainSlot.uvAttr.needsUpdate = true;
      curtainSlot.stateAttr.needsUpdate = true;
      curtainSlot.mesh.visible = true;
    }
    this.syncPoolCounts(this.prismNodePool, prismNodeIdx);
    this.syncInstancedMesh(this.prismHaloPool, prismHaloIdx, true);
    this.syncInstancedMesh(this.prismBifrostPool, prismBifrostIdx, true);
    this.syncInstancedMesh(this.prismScorchPool, prismScorchIdx, true);
    this.syncInstancedMesh(this.prismGuidePool, prismGuideIdx, true);
    this.syncInstancedMesh(this.vortexGlassHolePool, vortexGlassIdx, true);
    this.syncInstancedMesh(this.guillotineFramePool, guilFrameIdx, true);
    this.syncPoolCounts(this.guillotineArchPool, guilArchIdx);
    this.syncPoolCounts(this.guillotineBladePool, guilBladeIdx);

    // Auto-Targeted Taut Razor Whip Slashes (Fouet) with disciplined max-rank visual width cap
    let whipIdx = 0;
    for (let i = 0; i < engine.whipSlashes.length && whipIdx < MAX_WHIPS; i++) {
      const ws = engine.whipSlashes[i];
      const cosA = Math.cos(ws.angle);
      const sinA = Math.sin(ws.angle);
      const clampedLen = Math.min(24.0, ws.length);
      const clampedW = Math.min(4.9, Math.max(1.85, ws.width * 0.40));
      const midX = ws.x + cosA * (clampedLen * 0.5);
      const midZ = ws.z + sinA * (clampedLen * 0.5);
      if (!this.isWorldVisible(midX, midZ, clampedLen * 0.5 + clampedW * 0.5, 2.0)) continue;
      const prog = Math.max(0, Math.min(1, 1 - ws.life / Math.max(0.01, ws.maxLife)));
      _pos.set(midX, 0.92, midZ);
      _euler.set(0, Math.atan2(cosA, sinA), 0);
      _quat.setFromEuler(_euler);
      _scale.set(clampedW, 1, clampedLen);
      _mat4.compose(_pos, _quat, _scale);
      this.whipPool.setMatrixAt(whipIdx, _mat4);
      _color.setRGB(prog, ws.sweepSign > 0 ? 1.0 : 0.0, ws.isEcho ? 0.5 : ws.isBlood ? 1.0 : 0.0);
      this.whipPool.setColorAt(whipIdx++, _color);

      // Blazing supersonic crack starburst at the travelling tip & muzzle ignition flash at origin
      if (!ws.isEcho && prog < 0.80 && flareIdx < MAX_FLARES) {
        const alongFront = Math.min(0.92, THREE.MathUtils.smoothstep(prog, 0, 0.64) * 0.92);
        const tFront = Math.min(1, alongFront / 0.92);
        const signDir = ws.sweepSign > 0 ? 1 : -1;
        const env = THREE.MathUtils.smoothstep(tFront, 0, 0.22) * (1 - 0.42 * tFront);
        const wave = 0.23 * Math.sin(11.5 * tFront - 8.5 * prog) + 0.067 * Math.sin(19.0 * tFront - 13.0 * prog);
        const lat = signDir * env * wave * clampedW;
        const fwd = alongFront * clampedLen;
        const tipX = ws.x + cosA * fwd + sinA * lat;
        const tipZ = ws.z + sinA * fwd - cosA * lat;
        const crackPulse = Math.sin(Math.min(1, prog / 0.80) * Math.PI);
        _pos.set(tipX, 0.96, tipZ);
        _euler.set(0, prog * 5.0, 0);
        _quat.setFromEuler(_euler);
        _scale.setScalar(Math.max(1.2, clampedW * 0.68) * (0.65 + 0.85 * crackPulse));
        _mat4.compose(_pos, _quat, _scale);
        this.beamFlarePool.setMatrixAt(flareIdx, _mat4);
        if (ws.isBlood) _color.setRGB(1.0, 0.24, 0.36);
        else _color.setRGB(0.98, 0.96, 1.0);
        this.beamFlarePool.setColorAt(flareIdx++, _color);
      }
      if (!ws.isEcho && prog < 0.35 && flareIdx < MAX_FLARES) {
        const ign = 1.0 - prog / 0.35;
        _pos.set(ws.x, 0.92, ws.z);
        _quat.identity();
        _scale.setScalar(Math.max(0.9, clampedW * 0.45) * ign);
        _mat4.compose(_pos, _quat, _scale);
        this.beamFlarePool.setMatrixAt(flareIdx, _mat4);
        if (ws.isBlood) _color.setRGB(1.0, 0.32, 0.20);
        else _color.setRGB(0.68, 0.92, 1.0);
        this.beamFlarePool.setColorAt(flareIdx++, _color);
      }
    }
    this.syncInstancedMesh(this.whipPool, whipIdx, true);

    // Separate Optical Prismatic Lasers / Tethers vs Jagged High-Voltage Lightning Arcs + Width-Matched Start/End Flares
    // Two-pass priority: hostile enemy_laser beams always render FIRST so busy fights or Low quality never hide threats.
    for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < engine.beams.length; i++) {
      const b = engine.beams[i];
      if ((b.kind === 'enemy_laser' || b.kind === 'enemy_arc' || b.kind === 'chrono_stasis_beam') !== (pass === 0)) continue;
      const y1 = b.y1 ?? 0.72;
      const y2 = b.y2 ?? 0.72;
      const segHalf = Math.hypot(b.x2 - b.x1, b.z2 - b.z1) * 0.5 + b.width * 2.0 + 1.5;
      if (!this.isWorldVisible((b.x1 + b.x2) * 0.5, (b.z1 + b.z2) * 0.5, segHalf, Math.max(y1, y2) + 1.0)) {
        continue;
      }
      const lifeRatio = Math.max(0.15, b.life / Math.max(0.01, b.maxLife));
      const w = b.width * (0.5 + 0.5 * lifeRatio);

      if (b.kind === 'arc' || b.kind === 'enemy_arc') {
        const isHostileArc = b.kind === 'enemy_arc';
        if (arcIdx < MAX_ARCS) {
          const isSpasmArc = !isHostileArc && engine.deathPhase === 'spasm';
          this.setBeamTransform(
            this.arcPool,
            arcIdx,
            b.x1,
            b.z1,
            b.x2,
            b.z2,
            Math.max(1.25, w * 4.5),
            y1,
            y2
          );
          _color.setRGB(
            ((b.id * 17) % 100) / 100,
            isSpasmArc ? 0.35 : 1.0,
            isHostileArc ? 0.05 : b.isEcho ? 0.4 : 1.0
          );
          this.arcPool.setColorAt(arcIdx++, _color);
          if (flareIdx < MAX_FLARES) {
            _pos.set(b.x2, y2 + 0.06, b.z2);
            _quat.identity();
            _scale.setScalar((isSpasmArc ? 3.2 : isHostileArc ? 2.1 : 2.35) * lifeRatio);
            _mat4.compose(_pos, _quat, _scale);
            this.beamFlarePool.setMatrixAt(flareIdx, _mat4);
            if (isHostileArc) {
              _color.setRGB(1.0, 0.18, 0.24);
            } else {
              _color.setRGB(b.isEcho ? 0.38 : 0.85, b.isEcho ? 0.88 : 0.93, 1.0);
            }
            this.beamFlarePool.setColorAt(flareIdx++, _color);
          }
        }
        continue;
      }

      if (beamInnerIdx >= MAX_BEAMS) continue;
      const isChronoStasisBeam = b.kind === 'chrono_stasis_beam';
      const isEnemyLaser = b.kind === 'enemy_laser';
      const isThinTetraLaser = isEnemyLaser && b.width <= 0.28;
      const isPrismBeam = b.kind === 'prism_beam';
      const renderedW = isChronoStasisBeam
        ? w * 1.95
        : isThinTetraLaser
          ? w * 1.45
          : isEnemyLaser
            ? w * 2.75
            : b.kind === 'tether' ||
                b.kind === 'orbit_link' ||
                b.kind === 'vortex_link' ||
                b.kind === 'resonance_link'
              ? w * 1.55
              : isPrismBeam
                ? w * 1.85
                : w * 2.0;
      const segLen = Math.hypot(b.x2 - b.x1, y2 - y1, b.z2 - b.z1) || 1;
      const capFrac = Math.min(0.24, Math.max(0.04, (renderedW * 0.52) / segLen));

      this.setBeamTransform(
        this.beamInnerPool,
        beamInnerIdx,
        b.x1,
        b.z1,
        b.x2,
        b.z2,
        renderedW,
        y1,
        y2
      );
      _color.setRGB(
        isEnemyLaser ? 0.2 : 1.0,
        capFrac,
        isPrismBeam ? 0.58 : b.isEcho && !isEnemyLaser ? 0.25 : 1.0
      );
      this.beamInnerPool.setColorAt(beamInnerIdx++, _color);

      // Width-matched optical starburst flares so giant lasers & chromatic prism rays gleam crisply!
      if (b.kind !== 'orbit_link') {
        const flareScale =
          (isEnemyLaser ? Math.max(2.1, renderedW * 1.32) : Math.max(1.55, renderedW * 1.15)) *
          lifeRatio;
        const pHue = b.id % 3;
        const fR = isPrismBeam
          ? pHue === 0 ? 0.25 : pHue === 1 ? 0.96 : 1.0
          : b.isEcho && !isEnemyLaser ? 0.28 : 1;
        const fG = isPrismBeam
          ? pHue === 0 ? 0.95 : pHue === 1 ? 0.35 : 0.86
          : isEnemyLaser ? 0.14 : b.isEcho ? 0.82 : 1;
        const fB = isPrismBeam
          ? pHue === 0 ? 1.0 : pHue === 1 ? 0.95 : 0.3
          : isEnemyLaser ? 0.22 : 1;
        if (flareIdx < MAX_FLARES) {
          _pos.set(b.x1, y1 + 0.04, b.z1);
          _quat.identity();
          _scale.setScalar(flareScale);
          _mat4.compose(_pos, _quat, _scale);
          this.beamFlarePool.setMatrixAt(flareIdx, _mat4);
          _color.setRGB(fR, fG, fB);
          this.beamFlarePool.setColorAt(flareIdx++, _color);
        }
        if (flareIdx < MAX_FLARES) {
          _pos.set(b.x2, y2 + 0.04, b.z2);
          _quat.identity();
          _scale.setScalar(flareScale * 0.88);
          _mat4.compose(_pos, _quat, _scale);
          this.beamFlarePool.setMatrixAt(flareIdx, _mat4);
          _color.setRGB(fR, fG, fB);
          this.beamFlarePool.setColorAt(flareIdx++, _color);
        }
      }
    }
    }
    this.syncInstancedMesh(this.beamInnerPool, beamInnerIdx, true);
    this.syncInstancedMesh(this.arcPool, arcIdx, true);
    this.syncInstancedMesh(
      this.beamFlarePool,
      Math.min(flareIdx, this.qualityConfig.maxFlares),
      true
    );

    // Multi-wave Seismic Shockwaves & Translucent 3D Sphere Under-Layer
    let ringIdx = 0;
    let sphereIdx = 0;
    const maxRingsBudget = Math.min(MAX_RINGS, this.qualityConfig.maxRings);
    for (let i = 0; i < engine.rings.length && ringIdx < maxRingsBudget; i++) {
      const r = engine.rings[i];
      if (!this.isWorldVisible(r.x, r.z, r.radius + 1.0, r.showSphere ? r.radius * 0.7 : 0.4)) {
        continue;
      }
      _pos.set(r.x, 0.09, r.z);
      _quat.identity();
      _scale.set(r.radius, 1, r.radius);
      _mat4.compose(_pos, _quat, _scale);
      this.ringPool.setMatrixAt(ringIdx, _mat4);
      const inFadeOut = r.life <= 0 && !!r.fadeOutDuration && r.fadeOutDuration > 0;
      const lifeRatio = inFadeOut
        ? 1.0
        : r.fadeOutDuration && r.fadeOutDuration > 0
          ? 1.0
          : Math.max(0, Math.min(1, r.life / Math.max(0.01, r.maxLife)));
      const fadeMult = inFadeOut
        ? Math.pow(
            Math.max(0, Math.min(1, (r.fadeOutTimer ?? 0) / Math.max(0.01, r.fadeOutDuration!))),
            1.35
          )
        : 1.0;
      _color.setRGB(
        r.isEcho || r.tone === 'echo'
          ? 0.06
          : r.tone === 'dark'
            ? 0.30
            : r.tone === 'enemy_blast'
              ? 0.44
              : r.tone === 'vermilion'
                ? 1.0
                : r.tone === 'brass'
                  ? 0.68
                  : 0.20,
        lifeRatio,
        fadeMult
      );
      this.ringPool.setColorAt(ringIdx, _color);
      ringIdx++;

      if (r.showSphere && sphereIdx < MAX_RINGS) {
        _pos.set(r.x, 0.04, r.z);
        _quat.identity();
        _scale.set(r.radius * 0.96, r.radius * 0.56, r.radius * 0.96);
        _mat4.compose(_pos, _quat, _scale);
        this.sphereWavePool.setMatrixAt(sphereIdx, _mat4);
        this.sphereWavePool.setColorAt(sphereIdx, _color);
        sphereIdx++;
      }
    }
    // Boss Temporary Invulnerability Aegis Dome + Radiant Golden-White Halo (zero extra draw calls!)
    for (let ib = 0; ib < invulnBossCount; ib++) {
      const b = this._invulnBosses[ib];
      const pulse = 0.94 + 0.08 * Math.sin(vfxTime * 16 + ib * 1.7);
      if (ringIdx < maxRingsBudget) {
        _pos.set(b.x, 0.14 + b.y * 0.15, b.z);
        _quat.identity();
        _scale.set(b.r * pulse, 1, b.r * pulse);
        _mat4.compose(_pos, _quat, _scale);
        this.ringPool.setMatrixAt(ringIdx, _mat4);
        _color.setRGB(0.65, 0.95, 0.95);
        this.ringPool.setColorAt(ringIdx++, _color);
      }
      if (sphereIdx < MAX_RINGS) {
        _pos.set(b.x, 0.06 + b.y, b.z);
        _quat.identity();
        _scale.set(b.r * 0.98 * pulse, b.r * 0.92 * pulse, b.r * 0.98 * pulse);
        _mat4.compose(_pos, _quat, _scale);
        this.sphereWavePool.setMatrixAt(sphereIdx, _mat4);
        _color.setRGB(0.65, 0.88, 0.86);
        this.sphereWavePool.setColorAt(sphereIdx++, _color);
      }
    }
    this.syncInstancedMesh(this.ringPool, ringIdx, true);
    this.syncInstancedMesh(this.sphereWavePool, sphereIdx, true);

    // Pure jet-black unlit faceless liquid droplets + bigger borderless 4D colored mini-tesseracts
    let crysIdx = 0;
    let relicCount = 0;
    let relicEdgeIdx = 0;
    for (let i = 0; i < engine.crystals.length; i++) {
      const c = engine.crystals[i];

      if (c.relicType) {
        if (!this.isWorldVisible(c.x, c.z, 2.2, 2.5)) continue;
        if (relicCount < MAX_RELICS) {
          const isExpiring = c.relicLife !== undefined && c.relicLife <= 5.0 && !c.magnetized;
          const expUrgency = isExpiring ? 1 - Math.max(0, c.relicLife ?? 0) / 5.0 : 0;
          const shakeAmp = isExpiring ? 0.08 + expUrgency * 0.14 : 0;
          const rx = c.x + (isExpiring ? Math.sin(engine.elapsedSec * 46 + c.id * 1.7) * shakeAmp : 0);
          const rz = c.z + (isExpiring ? Math.cos(engine.elapsedSec * 53 + c.id * 2.3) * shakeAmp : 0);

          const t4 = engine.elapsedSec * (isExpiring ? 2.25 : 1.45) + c.phase;
          const cXW = Math.cos(t4 * 0.9);
          const sXW = Math.sin(t4 * 0.9);
          const cZW = Math.cos(t4 * 0.65);
          const sZW = Math.sin(t4 * 0.65);
          const cXY = Math.cos(t4 * 0.45);
          const sXY = Math.sin(t4 * 0.45);
          const d4 = 2.75;
          const miniScale = c.relicType === 'colossus' ? 0.48 : 0.42;
          // Elevated collectible mini-Tesseract (center cleanly above y = 0.85 + clearance) so it never clips the floor
          const floatY = 1.38 + Math.sin(engine.elapsedSec * 2.6 + c.phase) * 0.14;

          for (let vIdx = 0; vIdx < 16; vIdx++) {
            const v = TESSERACT_VERTS_4D[vIdx];
            let x = v[0];
            let y = v[1];
            let z = v[2];
            let w = v[3];

            const x1 = x * cXW - w * sXW;
            const w1 = x * sXW + w * cXW;
            x = x1;
            w = w1;

            const z1 = z * cZW - w * sZW;
            const w2 = z * sZW + w * cZW;
            z = z1;
            w = w2;

            const x2 = x * cXY - y * sXY;
            const y2 = x * sXY + y * cXY;
            x = x2;
            y = y2;

            const persp = (d4 / (d4 - w * 0.85)) * miniScale;
            this.relicProjected4D[vIdx].set(
              rx + x * persp,
              Math.max(0.24, floatY + y * persp * 0.92),
              rz + z * persp
            );
          }

          const blinkHz = 5.0 + expUrgency * 9.0;
          const blinkWhite = isExpiring && Math.sin(engine.elapsedSec * blinkHz * Math.PI * 2) > 0.05;
          const frameCol = blinkWhite
            ? RELIC_WHITE
            : c.relicType === 'nova'
              ? RELIC_WHITE
              : c.relicType === 'magnet'
                ? RELIC_RED
                : c.relicType === 'heal'
                  ? RELIC_GREEN
                  : c.relicType === 'chronos'
                    ? RELIC_CYAN
                    : c.relicType === 'mirror_clone'
                      ? RELIC_VIOLET
                      : c.relicType === 'singularity'
                        ? RELIC_SINGULARITY
                        : c.relicType === 'aegis_shield'
                          ? RELIC_AEGIS
                          : c.relicType === 'colossus'
                            ? RELIC_COLOSSUS
                            : RELIC_YELLOW;
          const coreCol = blinkWhite
            ? RELIC_WHITE
            : c.relicType === 'nova'
              ? RELIC_WHITE_CORE
              : c.relicType === 'magnet'
                ? RELIC_RED_CORE
                : c.relicType === 'heal'
                  ? RELIC_GREEN_CORE
                  : c.relicType === 'chronos'
                    ? RELIC_CYAN_CORE
                    : c.relicType === 'mirror_clone'
                      ? RELIC_VIOLET_CORE
                      : c.relicType === 'singularity'
                        ? RELIC_SINGULARITY_CORE
                        : c.relicType === 'aegis_shield'
                          ? RELIC_AEGIS_CORE
                          : c.relicType === 'colossus'
                            ? RELIC_COLOSSUS_CORE
                            : RELIC_YELLOW_CORE;
          const haloCol = blinkWhite
            ? RELIC_WHITE
            : c.relicType === 'singularity'
              ? RELIC_SINGULARITY_CORE
              : c.relicType === 'nova'
                ? RELIC_WHITE_CORE
                : frameCol;

          const edgeThick = c.relicType === 'colossus' ? 0.076 : 0.068;
          for (let eIdx = 0; eIdx < 32; eIdx++) {
            const [ia, ib] = TESSERACT_EDGES[eIdx];
            const va = this.relicProjected4D[ia];
            const vb = this.relicProjected4D[ib];

            _pos.addVectors(va, vb).multiplyScalar(0.5);
            _dir.subVectors(vb, va);
            const len = _dir.length() || 0.01;
            _dir.divideScalar(len);
            _quat.setFromUnitVectors(_up, _dir);

            _scale.set(edgeThick, len + edgeThick * 0.45, edgeThick);
            _mat4.compose(_pos, _quat, _scale);
            this.relicEdgeInst.setMatrixAt(relicEdgeIdx, _mat4);
            this.relicEdgeInst.setColorAt(relicEdgeIdx, frameCol);
            relicEdgeIdx++;
          }

          _pos.set(rx, floatY, rz);
          _euler.set(t4 * 0.9, t4 * 1.3, 0);
          _quat.setFromEuler(_euler);
          const coreScale =
            (c.relicType === 'colossus' ? 1.24 : 1.0) *
            (1.0 + Math.sin(engine.elapsedSec * 4.5 + c.phase) * 0.14);
          _scale.setScalar(coreScale);
          _mat4.compose(_pos, _quat, _scale);
          this.relicCoreInst.setMatrixAt(relicCount, _mat4);
          this.relicCoreInst.setColorAt(relicCount, coreCol);

          const haloPulse =
            (c.relicType === 'colossus' ? 1.48 : 1.28) +
            Math.sin(engine.elapsedSec * 3.4 + c.phase) * 0.1;
          _pos.set(rx, 0.055, rz);
          _euler.set(0, engine.elapsedSec * 0.72 + c.phase, 0);
          _quat.setFromEuler(_euler);
          _scale.set(haloPulse, 1, haloPulse);
          _mat4.compose(_pos, _quat, _scale);
          this.relicHaloInst.setMatrixAt(relicCount, _mat4);
          this.relicHaloInst.setColorAt(relicCount, haloCol);
          relicCount++;

          if (shadowIdx < MAX_SHADOWS) {
            _pos.set(rx, 0.02, rz);
            _quat.identity();
            const shS = c.relicType === 'colossus' ? 2.3 : 2.05;
            _scale.set(shS, 1, shS);
            _mat4.compose(_pos, _quat, _scale);
            this.shadowPool.setMatrixAt(shadowIdx++, _mat4);
          }
        }
        continue;
      }

      if (crysIdx >= MAX_CRYSTALS) continue;
      const puddleScale = c.visualScale ?? 1;
      const cullRadius = Math.max(1.6, 1.35 * puddleScale);
      if (!this.isWorldVisible(c.x, c.z, cullRadius, 1.5)) continue;
      const baseSize =
        (c.tier === 3 ? 0.84 : c.tier === 2 ? 0.72 : 0.58) * puddleScale;

      if (c.magnetized) {
        const spd = Math.hypot(c.vx, c.vz);
        const yaw = Math.atan2(c.vx, c.vz);
        const stretch = 1.05 + Math.min(2.2, spd * 0.062);
        const yRise = 0.16 + c.suckProgress * 0.96;
        _pos.set(c.x, yRise, c.z);
        _euler.set(0, yaw, 0);
        _quat.setFromEuler(_euler);
        _scale.set(baseSize * 0.66, baseSize * 0.44, baseSize * stretch);
      } else {
        _pos.set(c.x, 0.06, c.z);
        _quat.identity();
        _scale.set(baseSize * 1.2, baseSize * 0.22, baseSize * 1.2);
      }

      _mat4.compose(_pos, _quat, _scale);
      this.crystalPool.main.setMatrixAt(crysIdx, _mat4);
      this.crystalPool.main.setColorAt(crysIdx, c.isCoopShare ? SHARD_GLITCH_DARK : LIQUID_BLACK);
      crysIdx++;
    }

    // Active 4D Mirror Clone: true full-scale translucent holographic 4D Tesseract copy of the player!
    if (engine.cloneTimer > 0) {
      this.updateMirrorCloneTesseract(
        engine.cloneX,
        engine.cloneZ,
        engine.elapsedSec + this.runTimeOffset,
        engine.cloneHeading,
        engine.getFormTier(),
        engine.playerScale
      );
    } else {
      this.cloneGroup.visible = false;
    }

    // Co-op Allies (up to 8 remote 4D Tesseracts) + Real PBR Skins + Enchant Aura + 1000ms Zap Dodge Effect
    const remotePlayers = engine.getRemotePlayers();
    let allyEdgeIdx = 0;
    let allyShieldIdx = 0;
    let skinSlotUsed = 0;
    const tCoop = engine.elapsedSec + this.runTimeOffset;
    const nowWallMs = Date.now();
    const maxRemotes = Math.min(MAX_COOP_ALLIES, remotePlayers.length);

    for (let rIdx = 0; rIdx < maxRemotes; rIdx++) {
      const rp = remotePlayers[rIdx];
      if (!rp.connected) continue;

      // Record lightweight position history for the stylish 1000ms delayed 4D Dodge Zap effect (zero cut/freeze!)
      let trail = this.coopZapTrails.get(rp.slot);
      if (!trail) {
        trail = [];
        this.coopZapTrails.set(rp.slot, trail);
      }
      const lastSample = trail[trail.length - 1];
      if (!lastSample || nowWallMs - lastSample.t >= 45) {
        trail.push({ t: nowWallMs, x: rp.renderX, z: rp.renderZ, heading: rp.renderHeading });
        while (trail.length > 36 && nowWallMs - trail[0].t > 1400) {
          trail.shift();
        }
      }

      const isDodging =
        rp.status !== 'ghost' && (rp.shiftSeconds ?? 0) * 1000 > nowWallMs - rp.lastPacketAtMs;
      if (isDodging) {
        this.coopZapWasActive.set(rp.slot, nowWallMs + 340);
      }
      const zapFlashUntil = this.coopZapWasActive.get(rp.slot) ?? 0;
      const inZapFlash = nowWallMs < zapFlashUntil;

      // Display 1000ms delayed position while remote player is mid-Esquive 4D, then zap straight to live spot!
      let drawX = rp.renderX;
      let drawZ = rp.renderZ;
      let drawHeading = rp.renderHeading;
      if (isDodging && trail.length > 1) {
        const targetT = nowWallMs - 1000;
        let sample = trail[0];
        for (let k = trail.length - 1; k >= 0; k--) {
          if (trail[k].t <= targetT) {
            sample = trail[k];
            break;
          }
        }
        drawX = sample.x;
        drawZ = sample.z;
        drawHeading = sample.heading;
      }

      if (!this.isWorldVisible(drawX, drawZ, 3.2, 3.6)) continue;

      const isGhost = rp.status === 'ghost';
      const isShield = rp.status === 'shield';
      const hasEnchant = !isGhost && Boolean(rp.enchantEnabled);
      const tier: PlayerFormTier =
        rp.level >= 16 ? 4 : rp.level >= 10 ? 3 : rp.level >= 5 ? 2 : 1;
      const aXW = tCoop * (0.75 + tier * 0.14) + rp.slot * 0.7;
      const aZW = tCoop * (0.52 + tier * 0.1) + rp.slot * 0.45;
      const aXY = drawHeading * 0.35 + tCoop * 0.32;
      const cXW = Math.cos(aXW);
      const sXW = Math.sin(aXW);
      const cZW = Math.cos(aZW);
      const sZW = Math.sin(aZW);
      const cXY = Math.cos(aXY);
      const sXY = Math.sin(aXY);
      const baseScale = (tier === 4 ? 0.72 : tier === 3 ? 0.68 : tier === 2 ? 0.65 : 0.62) * (isGhost ? 0.88 : 1.0);
      const bobY = 1.58 + Math.sin(tCoop * 3.1 + rp.slot) * 0.08;

      for (let vIdx = 0; vIdx < 16; vIdx++) {
        const v = TESSERACT_VERTS_4D[vIdx];
        let x = v[0];
        let y = v[1];
        let z = v[2];
        let w = v[3];
        const x1 = x * cXW - w * sXW;
        w = x * sXW + w * cXW;
        x = x1;
        const z1 = z * cZW - w * sZW;
        w = z * sZW + w * cZW;
        z = z1;
        const x2 = x * cXY - y * sXY;
        y = x * sXY + y * cXY;
        x = x2;
        const persp = (2.75 / (2.75 - w * 0.85)) * baseScale;
        this.coopAllyProjected4D[vIdx].set(
          drawX + x * persp,
          bobY + y * persp * 0.92,
          drawZ + z * persp
        );
      }

      const edgeT = tier >= 3 ? 0.118 : 0.102;
      const res = this.renderCoopAllySkinSlot(
        skinSlotUsed,
        tCoop,
        edgeT,
        rp.tesseractColorId,
        rp.tesseractMaterialId,
        rp.energyColorId,
        hasEnchant,
        rp.enchantColorId,
        {
          isGhost,
          isShield,
          isDodging,
          inZapFlash,
          allyEdgeIdx,
          allyShieldIdx,
        }
      );
      skinSlotUsed++;
      allyEdgeIdx = res.allyEdgeIdx;
      allyShieldIdx = res.allyShieldIdx;

      if (!isGhost && shadowIdx < MAX_SHADOWS) {
        _pos.set(drawX, 0.02, drawZ);
        _quat.identity();
        _scale.set(2.3, 1, 2.3);
        _mat4.compose(_pos, _quat, _scale);
        this.shadowPool.setMatrixAt(shadowIdx++, _mat4);
      }
    }
    for (let s = skinSlotUsed; s < this.coopAllySkinMeshes.length; s++) {
      this.coopAllySkinMeshes[s].count = 0;
      this.coopAllyJointMeshes[s].count = 0;
      this.coopAllyEnchantAuraMeshes[s].count = 0;
    }
    this.syncInstancedMesh(this.coopAllyEdgeInst, 0, true);
    this.syncInstancedMesh(this.coopAllyInnerInst, allyEdgeIdx, true);
    this.syncInstancedMesh(this.coopAllyShieldInst, allyShieldIdx, true);

    // Translucent evolution shield domes (CHOIX / BOUCLIER ILLIMITÉ) & glowing cyan revive rings around ghosts
    let shieldDomeIdx = 0;
    let reviveRingIdx = 0;
    if (engine.getLocalCoopStatus() === 'ghost') {
      const boosted = engine.coopReviveBoosted;
      const pulseR = boosted ? 1.02 + Math.sin(tCoop * 10) * 0.05 : 1.0 + Math.sin(tCoop * 3.5) * 0.03;
      _pos.set(engine.playerX, 0.06, engine.playerZ);
      _quat.identity();
      _scale.set(pulseR, 1, pulseR);
      _mat4.compose(_pos, _quat, _scale);
      this.coopReviveRingInst.setMatrixAt(reviveRingIdx, _mat4);
      _color.setHex(boosted ? 0x34d399 : 0x22d3ee);
      this.coopReviveRingInst.setColorAt(reviveRingIdx, _color);
      reviveRingIdx++;
    }
    for (let rIdx = 0; rIdx < remotePlayers.length; rIdx++) {
      const rp = remotePlayers[rIdx];
      if (!rp.connected || rp.inLobby) continue;
      if (rp.status === 'shield' && shieldDomeIdx < MAX_COOP_ALLIES) {
        _pos.set(rp.renderX, 1.38, rp.renderZ);
        _euler.set(tCoop * 0.35 + rp.slot, tCoop * 0.85, tCoop * 0.25);
        _quat.setFromEuler(_euler);
        const sDome = 1.0 + Math.sin(tCoop * 5.2 + rp.slot) * 0.05;
        _scale.setScalar(sDome);
        _mat4.compose(_pos, _quat, _scale);
        this.coopAllyShieldDomeInst.setMatrixAt(shieldDomeIdx++, _mat4);
      } else if (rp.status === 'ghost' && reviveRingIdx < MAX_COOP_ALLIES + 1) {
        const pulseR = 1.0 + Math.sin(tCoop * 4.5 + rp.slot) * 0.035;
        _pos.set(rp.renderX, 0.06, rp.renderZ);
        _quat.identity();
        _scale.set(pulseR, 1, pulseR);
        _mat4.compose(_pos, _quat, _scale);
        this.coopReviveRingInst.setMatrixAt(reviveRingIdx, _mat4);
        _color.setHex(0x22d3ee);
        this.coopReviveRingInst.setColorAt(reviveRingIdx, _color);
        reviveRingIdx++;
      }
    }
    this.syncInstancedMesh(this.coopAllyShieldDomeInst, shieldDomeIdx, false);
    this.syncInstancedMesh(this.coopReviveRingInst, reviveRingIdx, true);

    // Dual-Strand Braided Harmonic Plasma-Lightning Co-op Tether (distinct from the single-bolt jagged 'arc' weapon)
    const tetherLinks = engine.getCoopTetherLinks();
    let tetherPIdx = 0;
    const crackleTick = Math.floor(tCoop * 24);
    for (let lIdx = 0; lIdx < tetherLinks.length && tetherPIdx < MAX_COOP_TETHER_PARTICLES; lIdx++) {
      const link = tetherLinks[lIdx];
      _tetherColA.setHex(link.colorHexA);
      _tetherColB.setHex(link.colorHexB);
      const dx = link.x2 - link.x1;
      const dz = link.z2 - link.z1;
      const len = Math.hypot(dx, dz) || 1;
      const perpX = -dz / len;
      const perpZ = dx / len;
      const segsPerStrand = Math.max(8, Math.min(18, Math.round(len * 1.35)));
      const braidRadius = (0.14 + (1 - link.strength) * 0.12) * Math.min(1.25, len * 0.14);
      const thicknessBase = 0.72 + link.strength * 0.78;

      // Two counter-phased braided electric plasma filaments twisting gently between linked players
      for (let strand = 0; strand < 2; strand++) {
        const phaseOff = strand * Math.PI;
        const strandDir = strand === 0 ? 1 : -1;
        for (let s = 0; s < segsPerStrand && tetherPIdx < MAX_COOP_TETHER_PARTICLES; s++) {
          const u0 = s / segsPerStrand;
          const u1 = (s + 1) / segsPerStrand;

          const env0 = Math.sin(u0 * Math.PI);
          const env1 = Math.sin(u1 * Math.PI);
          const jitter0 =
            s === 0
              ? 0
              : Math.sin(crackleTick * 17.3 + s * 9.1 + strand * 5.7 + lIdx * 3.1) * 0.11 * env0;
          const jitter1 =
            s + 1 === segsPerStrand
              ? 0
              : Math.sin(crackleTick * 17.3 + (s + 1) * 9.1 + strand * 5.7 + lIdx * 3.1) * 0.11 * env1;

          const helix0 = u0 * Math.PI * 4.0 - tCoop * 7.5 * strandDir + phaseOff;
          const helix1 = u1 * Math.PI * 4.0 - tCoop * 7.5 * strandDir + phaseOff;
          const offLat0 = Math.sin(helix0) * braidRadius * env0 + jitter0;
          const offLat1 = Math.sin(helix1) * braidRadius * env1 + jitter1;
          const offY0 = 1.24 + Math.cos(helix0) * braidRadius * 0.75 * env0 + env0 * 0.18;
          const offY1 = 1.24 + Math.cos(helix1) * braidRadius * 0.75 * env1 + env1 * 0.18;

          _tetherPtA.set(link.x1 + dx * u0 + perpX * offLat0, offY0, link.z1 + dz * u0 + perpZ * offLat0);
          _tetherPtB.set(link.x1 + dx * u1 + perpX * offLat1, offY1, link.z1 + dz * u1 + perpZ * offLat1);

          _pos.addVectors(_tetherPtA, _tetherPtB).multiplyScalar(0.5);
          _dir.subVectors(_tetherPtB, _tetherPtA);
          const segLen = _dir.length() || 0.01;
          _dir.divideScalar(segLen);
          _quat.setFromUnitVectors(_up, _dir);

          const uMid = (u0 + u1) * 0.5;
          const strengthBoost = 0.65 + link.strength * 0.9;
          const pulse = 0.78 + 0.38 * Math.sin(uMid * 14.0 - tCoop * (11.0 + link.strength * 10.0) * strandDir);
          const thick = thicknessBase * strengthBoost * (0.62 + Math.sin(uMid * Math.PI) * 0.5) * pulse;
          _scale.set(thick, segLen * 1.1, thick);
          _mat4.compose(_pos, _quat, _scale);
          this.coopTetherParticleInst.setMatrixAt(tetherPIdx, _mat4);

          _color.copy(_tetherColA).lerp(_tetherColB, uMid);
          // Intensity and color shift toward golden-cyan plasma as resonance nears 100%
          if (link.strength > 0.65) {
            const hiMix = (link.strength - 0.65) / 0.35;
            _color.lerp(_tetherColHot, hiMix * 0.52);
          }
          _color.lerp(_introWhiteCol, (strand === 0 ? 0.32 : 0.46) + link.strength * 0.24);
          this.coopTetherParticleInst.setColorAt(tetherPIdx, _color);
          tetherPIdx++;
        }
      }

      // 3 traveling plasma-charge nodes gliding along the electric centerline
      for (let n = 0; n < 3 && tetherPIdx < MAX_COOP_TETHER_PARTICLES; n++) {
        const uNode = (n / 3 + tCoop * (0.72 + link.strength * 0.65)) % 1;
        const envN = Math.sin(uNode * Math.PI);
        _pos.set(link.x1 + dx * uNode, 1.24 + envN * 0.2, link.z1 + dz * uNode);
        _euler.set(tCoop * 6 + n, tCoop * 5, tCoop * 4);
        _quat.setFromEuler(_euler);
        const nodeSz = (1.55 + link.strength * 1.1) * (0.65 + envN * 0.45);
        _scale.set(nodeSz, nodeSz * 0.24, nodeSz);
        _mat4.compose(_pos, _quat, _scale);
        this.coopTetherParticleInst.setMatrixAt(tetherPIdx, _mat4);
        _color.copy(_tetherColA).lerp(_tetherColB, uNode).lerp(_introWhiteCol, 0.72);
        this.coopTetherParticleInst.setColorAt(tetherPIdx, _color);
        tetherPIdx++;
      }
    }
    this.syncInstancedMesh(this.coopTetherParticleInst, tetherPIdx, true);

    this.crystalPool.outline.count = 0;
    this.syncInstancedMesh(this.crystalPool.main, crysIdx, true);

    this.syncInstancedMesh(this.relicEdgeInst, relicEdgeIdx, true);
    this.syncInstancedMesh(this.relicCoreInst, relicCount, true);
    this.syncInstancedMesh(this.relicHaloInst, relicCount, true);

    this.syncInstancedMesh(this.shadowPool, shadowIdx);

    // Multi-shape Physical Disassembly Shards & Teleport Dust Puffs
    const shardCounts = this._shardCounts;
    const shardOutlineCounts = this._shardOutlineCounts;
    const maxShardsPerShape = Math.min(MAX_SHARDS_PER_SHAPE, this.qualityConfig.maxShardsPerShape);
    const drawShardOutlines = this.smoothShardOutlineFactor > 0.02;
    for (let s = 0; s < SHARD_SHAPES.length; s++) {
      const shape = SHARD_SHAPES[s];
      shardCounts[shape] = 0;
      shardOutlineCounts[shape] = 0;
    }
    for (let i = 0; i < engine.shards.length; i++) {
      const s = engine.shards[i];
      if (!this.isWorldVisible(s.x, s.z, 1.2, s.y + 1.5, Math.min(0, s.y - 1.0))) continue;
      const idx = shardCounts[s.shape];
      if (idx >= maxShardsPerShape) continue;
      shardCounts[s.shape] = idx + 1;
      const pool = this.shardPools[s.shape];
      const fade = s.life < 0.28 ? Math.max(0.02, s.life / 0.28) : 1;
      _pos.set(s.x, s.y, s.z);
      _euler.set(s.rx, s.ry, s.rz);
      _quat.setFromEuler(_euler);
      const isGlowingSpark = s.tone === 'gold' || s.tone === 'ember' || s.tone === 'crimson';
      const isCrimsonCrit = s.tone === 'crimson';
      _scale.set(
        s.sx * fade * (isCrimsonCrit ? 0.65 : isGlowingSpark ? 0.82 : 1),
        s.sy * fade * (isCrimsonCrit ? 1.95 : isGlowingSpark ? 1.35 : 1),
        s.sz * fade * (isCrimsonCrit ? 0.65 : isGlowingSpark ? 0.82 : 1)
      );
      _mat4.compose(_pos, _quat, _scale);
      pool.main.setMatrixAt(idx, _mat4);
      if (drawShardOutlines && !isGlowingSpark) {
        const oIdx = shardOutlineCounts[s.shape]++;
        pool.outline.setMatrixAt(oIdx, _mat4);
      }
      _color.copy(
        s.tone === 'crimson'
          ? SHARD_CRIMSON
          : s.tone === 'gold'
            ? SHARD_GOLD
            : s.tone === 'glitch_dark'
              ? SHARD_GLITCH_DARK
              : s.tone === 'glitch_light'
                ? SHARD_GLITCH_LIGHT
                : s.tone === 'ember'
                  ? SHARD_EMBER
                  : s.tone === 'dust'
                    ? SHARD_DUST
                    : s.tone === 'vermilion'
                      ? SHARD_LIGHT
                      : s.tone === 'brass'
                        ? SHARD_MID
                        : SHARD_DARK
      );
      pool.main.setColorAt(idx, _color);
    }
    for (let s = 0; s < SHARD_SHAPES.length; s++) {
      const shape = SHARD_SHAPES[s];
      const pool = this.shardPools[shape];
      this.syncInstancedMesh(pool.main, shardCounts[shape], true);
      this.syncInstancedMesh(pool.outline, drawShardOutlines ? shardOutlineCounts[shape] : 0, false);
    }

    const chronosVisual = engine.chronosTimer > 0 ? Math.min(1, engine.chronosTimer / 0.8) : 0;
    const targetSandevistan = engine.shiftSeconds > 0 ? Math.min(1, engine.shiftSeconds / 0.16) : 0;
    const sandeRate = targetSandevistan > this.smoothSandevistan ? 18 : 5.5;
    this.smoothSandevistan = THREE.MathUtils.damp(
      this.smoothSandevistan,
      targetSandevistan,
      sandeRate,
      Math.max(0.001, dt)
    );
    this.presentFrame(
      vfxTime,
      engine.distortionPulse,
      chronosVisual,
      0,
      0,
      this.smoothSandevistan
    );

    // Lightweight 2D HUD overlay canvas:
    // 1) Crisp red critical lightning beams + flowing crimson spark bursts (NO floating crit text!)
    // 2) Intentional 12m+ Pac-Man 256 kill-screen edge overflow artifacts (clean, readable, non-intrusive)
    if (this.overlayCtx) {
      const overflowIntensity = engine.getOverflowIntensity();
      const hasCritBolts = engine.critBolts.length > 0 && engine.deathPhase === 'none';
      const showOverflow = overflowIntensity > 0 && engine.deathPhase === 'none';

      if (hasCritBolts || showOverflow) {
        if (this.overlayCanvas.style.display !== 'block') {
          this.overlayCanvas.style.display = 'block';
        }
        const ctx = this.overlayCtx;
        const cw = this.overlayCanvas.width;
        const ch = this.overlayCanvas.height;
        ctx.clearRect(0, 0, cw, ch);
        this.overlayDirty = true;
        const dpr = this.computeOverlayDpr(this.renderer.getPixelRatio());
        this.camera.updateMatrixWorld();
        ctx.save();

        // A. Red Critical Lightning Bolts — lighter, taller, shooting skyward and dissolving cleanly upward
        if (hasCritBolts) {
          const maxBolts = Math.min(engine.critBolts.length, Math.max(8, this.qualityConfig.maxCritPopups));
          const startIdx = engine.critBolts.length - maxBolts;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';

          for (let i = startIdx; i < engine.critBolts.length; i++) {
            const bolt = engine.critBolts[i];
            _pos.set(bolt.x, bolt.y, bolt.z).project(this.camera);
            if (_pos.z > 1) continue;
            const tx = (_pos.x * 0.5 + 0.5) * cw;
            const ty = (-_pos.y * 0.5 + 0.5) * ch;

            const seed = bolt.seed;
            const leanX = Math.sin(seed * 3.17) * 44 * dpr;
            // Much taller vertical reach (~1.85x) so lightning rises cleanly into the sky
            const boltHeight = (275 + (seed % 115)) * dpr;
            const sx = tx + leanX;
            const sy = ty - boltHeight;

            const lifeFrac = Math.max(0, Math.min(1, bolt.life / bolt.maxLife));
            const progress = 1 - lifeFrac;

            // Smooth upward launch (0..0.20) then smooth bottom-to-top detachment & upward vanish (0.15..1.0)
            const headT = Math.min(1, progress / 0.2);
            const headU = headT * headT * (3 - 2 * headT);
            const tailT = Math.max(0, Math.min(1, (progress - 0.15) / 0.85));
            const tailU = tailT * tailT * (3 - 2 * tailT);
            const span = Math.max(0.001, headU - tailU);
            const alpha = Math.pow(lifeFrac, 0.72) * Math.min(1, span * 3.2);
            if (alpha <= 0.015) continue;

            // Build deterministic 8-segment lightning polyline from impact (u=0) upward to sky (u=1)
            const segs = 8;
            const samplePoint = (u: number): [number, number] => {
              const env = Math.sin(u * Math.PI);
              const jag =
                (Math.sin(seed * 11.3 + u * segs * 5.7) * 14 +
                  Math.cos(seed * 7.1 + u * segs * 9.3) * 5.5) *
                dpr *
                env;
              return [tx + (sx - tx) * u + jag, ty + (sy - ty) * u];
            };

            const ptsX: number[] = [];
            const ptsY: number[] = [];
            const activeSteps = 7;
            for (let k = 0; k <= activeSteps; k++) {
              const u = tailU + (headU - tailU) * (k / activeSteps);
              const [px, py] = samplePoint(u);
              ptsX.push(px);
              ptsY.push(py);
            }

            const startX = ptsX[0];
            const startY = ptsY[0];
            const endX = ptsX[activeSteps];
            const endY = ptsY[activeSteps];

            // Vertical gradient along the visible rising segment: soft tail -> bright core -> seamless fade toward top
            const glowGrad = ctx.createLinearGradient(startX, startY, endX, endY);
            glowGrad.addColorStop(0.0, 'rgba(220, 38, 38, 0.0)');
            glowGrad.addColorStop(0.18, 'rgba(220, 38, 38, 0.92)');
            glowGrad.addColorStop(0.62, 'rgba(220, 38, 38, 0.55)');
            glowGrad.addColorStop(1.0, 'rgba(220, 38, 38, 0.0)');

            const boltGrad = ctx.createLinearGradient(startX, startY, endX, endY);
            boltGrad.addColorStop(0.0, 'rgba(255, 30, 56, 0.0)');
            boltGrad.addColorStop(0.16, 'rgba(255, 30, 56, 1.0)');
            boltGrad.addColorStop(0.66, 'rgba(255, 45, 72, 0.65)');
            boltGrad.addColorStop(1.0, 'rgba(255, 45, 72, 0.0)');

            const coreGrad = ctx.createLinearGradient(startX, startY, endX, endY);
            coreGrad.addColorStop(0.0, 'rgba(255, 241, 242, 0.0)');
            coreGrad.addColorStop(0.15, 'rgba(255, 241, 242, 1.0)');
            coreGrad.addColorStop(0.55, 'rgba(255, 241, 242, 0.55)');
            coreGrad.addColorStop(1.0, 'rgba(255, 241, 242, 0.0)');

            // 1. Light crimson electric aura
            ctx.globalAlpha = alpha * 0.36;
            ctx.strokeStyle = glowGrad;
            ctx.lineWidth = (4.2 * lifeFrac + 1.0) * dpr;
            ctx.beginPath();
            ctx.moveTo(ptsX[0], ptsY[0]);
            for (let k = 1; k <= activeSteps; k++) ctx.lineTo(ptsX[k], ptsY[k]);
            ctx.stroke();

            // 2. Crisp scarlet primary filament
            ctx.globalAlpha = alpha * 0.86;
            ctx.strokeStyle = boltGrad;
            ctx.lineWidth = (2.0 * lifeFrac + 0.65) * dpr;
            ctx.beginPath();
            ctx.moveTo(ptsX[0], ptsY[0]);
            for (let k = 1; k <= activeSteps; k++) ctx.lineTo(ptsX[k], ptsY[k]);
            ctx.stroke();

            // 3. Fine white-rose core filament
            ctx.globalAlpha = alpha * 0.9;
            ctx.strokeStyle = coreGrad;
            ctx.lineWidth = (0.85 * lifeFrac + 0.35) * dpr;
            ctx.beginPath();
            ctx.moveTo(ptsX[0], ptsY[0]);
            for (let k = 1; k <= activeSteps; k++) ctx.lineTo(ptsX[k], ptsY[k]);
            ctx.stroke();

            // 4. Delicate upward forked spark off mid-bolt (only while mid-bolt is visible)
            const forkU = 0.44;
            if (forkU > tailU + 0.05 && forkU < headU - 0.05) {
              const [fx0, fy0] = samplePoint(forkU);
              const forkDir = (bolt.id & 1) === 0 ? 1 : -1;
              const fx1 = fx0 + forkDir * 14 * dpr;
              const fy1 = fy0 - 24 * dpr;
              const fx2 = fx1 + forkDir * 10 * dpr;
              const fy2 = fy1 - 28 * dpr;
              const forkGrad = ctx.createLinearGradient(fx0, fy0, fx2, fy2);
              forkGrad.addColorStop(0, 'rgba(255, 30, 56, 0.85)');
              forkGrad.addColorStop(1, 'rgba(255, 30, 56, 0.0)');
              ctx.globalAlpha = alpha * 0.58;
              ctx.strokeStyle = forkGrad;
              ctx.lineWidth = 1.15 * dpr;
              ctx.beginPath();
              ctx.moveTo(fx0, fy0);
              ctx.lineTo(fx1, fy1);
              ctx.lineTo(fx2, fy2);
              ctx.stroke();
            }

            // 5. Crisp brief impact diamond (fades early as the bolt rises away)
            const impactFade = Math.max(0, 1 - progress * 2.2);
            if (impactFade > 0.02) {
              const starR = (7.5 + progress * 9) * dpr * impactFade;
              ctx.globalAlpha = impactFade * 0.85;
              ctx.fillStyle = '#FFF1F2';
              ctx.beginPath();
              ctx.moveTo(tx, ty - starR * 1.25);
              ctx.lineTo(tx + starR * 0.32, ty);
              ctx.lineTo(tx, ty + starR * 0.75);
              ctx.lineTo(tx - starR * 0.32, ty);
              ctx.closePath();
              ctx.fill();
            }

            // Light rising crimson sparks drifting upward
            const pCount = 5;
            ctx.strokeStyle = '#FF2A48';
            ctx.lineWidth = 1.25 * dpr;
            for (let p = 0; p < pCount; p++) {
              const spreadX = (Math.sin(seed * 1.9 + p * 2.4) * 26) * dpr;
              const riseDist = (16 + progress * (78 + (p % 3) * 26)) * dpr;
              const trailLen = (8 + lifeFrac * 9) * dpr;
              const px = tx + spreadX * (0.35 + progress * 0.85);
              const py2 = ty - riseDist;
              const py1 = py2 + trailLen;
              ctx.globalAlpha = alpha * (p % 2 === 0 ? 0.68 : 0.45);
              ctx.beginPath();
              ctx.moveTo(px, py1);
              ctx.lineTo(px, py2);
              ctx.stroke();
            }
          }
        }

        // B. Intentional Pac-Man 256 / Dimensional Overflow Right-Edge Kill-Screen Artifacts (12m+)
        if (showOverflow) {
          const reducedMotion =
            typeof window !== 'undefined' &&
            typeof window.matchMedia === 'function' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          const stepTick = Math.floor(vfxTime * (reducedMotion ? 1.5 : 5.5));
          const cellSize = Math.round(13 * dpr);
          const colCount = Math.max(2, Math.min(6, Math.round(2 + overflowIntensity * 4)));
          const blockCount = Math.round((reducedMotion ? 8 : 16) + overflowIntensity * (reducedMotion ? 10 : 28));
          const palette = ['#00E5FF', '#FF0099', '#FACC15', '#D9F99D', '#0E0E10', '#FFFFFF'];
          const glyphs = ['0xFF', '256', '▓', '▒', '▀', '▄', '§', 'Ø', 'A9', '7F'];

          ctx.font = `900 ${Math.round(9 * dpr)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';

          for (let b = 0; b < blockCount; b++) {
            const h1 = Math.abs(Math.sin((b + 1) * 12.9898 + stepTick * 0.73) * 43758.5453);
            const r1 = h1 - Math.floor(h1);
            const h2 = Math.abs(Math.sin((b + 3) * 78.233 + stepTick * 0.41) * 19341.123);
            const r2 = h2 - Math.floor(h2);

            const col = Math.floor(r1 * colCount);
            const bx = cw - (col + 1) * cellSize - 4 * dpr;
            const by = Math.floor((r2 * ch) / cellSize) * cellSize;
            const color = palette[(b + stepTick) % palette.length];

            ctx.globalAlpha = (0.14 + overflowIntensity * 0.34) * (1 - col / (colCount + 1.2));
            if ((b + stepTick) % 3 === 0) {
              ctx.fillStyle = color;
              ctx.fillRect(bx, by, cellSize - 2 * dpr, cellSize - 2 * dpr);
            } else {
              ctx.fillStyle = color;
              ctx.fillText(glyphs[(b + stepTick) % glyphs.length], bx + cellSize * 0.5, by + cellSize * 0.5);
            }
          }

          // Rare crisp horizontal chromatic tear hairline during high overflow (>35%)
          if (!reducedMotion && overflowIntensity > 0.35 && stepTick % 11 === 0) {
            const bandY = ((stepTick * 97) % Math.max(100, ch - 80)) + 40;
            ctx.globalAlpha = 0.22 * overflowIntensity;
            ctx.fillStyle = '#00E5FF';
            ctx.fillRect(cw * 0.55, bandY, cw * 0.45, 2 * dpr);
            ctx.fillStyle = '#FF0099';
            ctx.fillRect(cw * 0.58, bandY + 2 * dpr, cw * 0.42, 1.5 * dpr);
          }
        }

        ctx.restore();
      } else {
        this.clearOverlayIfNeeded();
      }
    }
  }

  private setBeamTransform(
    pool: THREE.InstancedMesh,
    index: number,
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    width: number,
    y1 = 0.72,
    y2 = 0.72
  ): void {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dy, dz) || 0.01;
    _pos.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, (z1 + z2) * 0.5);
    _dir.set(dx / len, dy / len, dz / len);
    _quat.setFromUnitVectors(_forward, _dir);
    _scale.set(width, 1, len);
    _mat4.compose(_pos, _quat, _scale);
    pool.setMatrixAt(index, _mat4);
  }

  private updateArchitecturalPlinths(
    cx: number,
    cz: number,
    arenaId: SpawnArenaId = 'base',
    arenaSeed = 1337,
    cullToIsoViewport = false
  ): void {
    if (
      !this.plinthCacheDirty &&
      arenaId === this.lastPlinthArena &&
      arenaSeed === this.lastPlinthSeed &&
      cullToIsoViewport === this.lastPlinthCull &&
      Math.abs(cx - this.lastPlinthX) < 0.25 &&
      Math.abs(cz - this.lastPlinthZ) < 0.25
    ) {
      return;
    }
    this.plinthCacheDirty = false;
    this.lastPlinthX = cx;
    this.lastPlinthZ = cz;
    this.lastPlinthArena = arenaId;
    this.lastPlinthSeed = arenaSeed;
    this.lastPlinthCull = cullToIsoViewport;

    const spacing = 19;
    const baseGx = Math.floor(cx / spacing);
    const baseGz = Math.floor(cz / spacing);
    let plinthIdx = 0;
    let spireIdx = 0;
    let anchorIdx = 0;
    let tetraIdx = 0;
    let torusIdx = 0;
    let hourglassIdx = 0;
    const propMode = this.qualityConfig.decorativeProps;
    const drawOutlines = this.qualityConfig.enemyOutlines;

    if (propMode !== 'off') {
      const minHash =
        arenaId === 'fog_desert'
          ? 8
          : arenaId === 'abyss'
            ? 7
            : arenaId === 'columns_zone'
              ? 8
              : 5;

      const cellRand = (gx: number, gz: number, salt: number): number => {
        let h = (gx * 374761393 + gz * 668265263 + (arenaSeed ^ salt) * 1442695041) | 0;
        h = Math.imul(h ^ (h >>> 13), 1274126177);
        return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
      };

      for (let gx = baseGx - 3; gx <= baseGx + 3; gx++) {
        for (let gz = baseGz - 3; gz <= baseGz + 3; gz++) {
          if (plinthIdx >= MAX_PROPS) break;
          const hash = Math.abs(Math.imul(gx * 73856093 ^ gz * 19349663, 2654435761)) % 12;
          if (hash < minHash) continue;

          const rOffX = cellRand(gx, gz, 11);
          const rOffZ = cellRand(gx, gz, 23);
          const wx = gx * spacing + (rOffX - 0.5) * 12.5;
          const wz = gz * spacing + (rOffZ - 0.5) * 12.5;
          if (cullToIsoViewport && !this.isWorldVisible(wx, wz, 4.5, 8.5)) {
            continue;
          }
          if (arenaId === 'colossal_island' && !isOnColossalTerrain(wx, wz, 2.4, arenaSeed)) {
            continue;
          }

          const rRot = cellRand(gx, gz, 37);
          const rSx = cellRand(gx, gz, 53);
          const rSz = cellRand(gx, gz, 71);
          const rSy = cellRand(gx, gz, 89);

          const yaw = rRot * Math.PI * 2;
          const sx = 0.58 + rSx * 1.05;
          const sz = 0.58 + rSz * 1.05;
          const sy = 0.48 + rSy * 1.15;

          _pos.set(wx, 0.22 * sy, wz);
          _euler.set(0, yaw, 0);
          _quat.setFromEuler(_euler);
          _scale.set(sx, sy, sz);
          _mat4.compose(_pos, _quat, _scale);

          if (arenaId === 'base') {
            this.pillarPool.main.setMatrixAt(plinthIdx, _mat4);
            if (drawOutlines) {
              this.pillarPool.outline.setMatrixAt(plinthIdx, _mat4);
            }
            plinthIdx++;
          } else if (arenaId === 'abyss' && torusIdx < MAX_PROPS) {
            _euler.set(Math.PI * 0.5, yaw, 0);
            _quat.setFromEuler(_euler);
            _scale.setScalar(sx * 1.1);
            _mat4.compose(_pos, _quat, _scale);
            this.torusPropPool.main.setMatrixAt(torusIdx, _mat4);
            if (drawOutlines) {
              this.torusPropPool.outline.setMatrixAt(torusIdx, _mat4);
            }
            torusIdx++;
          } else if (arenaId === 'fog_desert' && tetraIdx < MAX_PROPS) {
            _scale.set(sx * 1.15, sy * 0.8, sz * 1.15);
            _mat4.compose(_pos, _quat, _scale);
            this.tetraPropPool.main.setMatrixAt(tetraIdx, _mat4);
            if (drawOutlines) {
              this.tetraPropPool.outline.setMatrixAt(tetraIdx, _mat4);
            }
            tetraIdx++;
          } else if (arenaId === 'colossal_island' && anchorIdx < MAX_PROPS) {
            _scale.setScalar(sx * 0.95);
            _mat4.compose(_pos, _quat, _scale);
            this.anchorPool.main.setMatrixAt(anchorIdx, _mat4);
            if (drawOutlines) {
              this.anchorPool.outline.setMatrixAt(anchorIdx, _mat4);
            }
            anchorIdx++;
          } else if (arenaId === 'columns_zone' && spireIdx < MAX_PROPS) {
            _scale.set(sx * 0.9, sy * 1.2, sz * 0.9);
            _mat4.compose(_pos, _quat, _scale);
            this.spirePool.main.setMatrixAt(spireIdx, _mat4);
            if (drawOutlines) {
              this.spirePool.outline.setMatrixAt(spireIdx, _mat4);
            }
            spireIdx++;
          } else if (arenaId === 'hourglass_sanctum' && hourglassIdx < MAX_PROPS) {
            // Les Gardiens du Temps: Monumental bronze/gold Hourglass steles anchored on the astrolabe floor
            const hgScale = 0.72 + rSx * 0.56;
            _pos.set(wx, 0, wz);
            _euler.set(0, yaw, 0);
            _quat.setFromEuler(_euler);
            _scale.set(hgScale, hgScale * (0.88 + rSy * 0.42), hgScale);
            _mat4.compose(_pos, _quat, _scale);
            this.hourglassPropPool.main.setMatrixAt(hourglassIdx, _mat4);
            if (drawOutlines) {
              this.hourglassPropPool.outline.setMatrixAt(hourglassIdx, _mat4);
            }
            hourglassIdx++;
          }

          if (propMode === 'full' && hash >= 8) {
            const rSpireH = cellRand(gx, gz, 107);
            const rSpireW = cellRand(gx, gz, 131);
            const rSpireRot = cellRand(gx, gz, 149);
            const spireH = 0.65 + rSpireH * 1.05;
            const spireW = 0.56 + rSpireW * 0.68;

            if (arenaId === 'base' && plinthIdx < MAX_PROPS) {
              // Cube Realm: Stacked stepped cubes & hovering tilted cube block
              const cubeS = 0.42 + rSpireW * 0.36;
              _pos.set(wx, 0.56 * sy + 0.28 * cubeS * 3.0, wz);
              _euler.set(0, rSpireRot * Math.PI * 2, 0);
              _quat.setFromEuler(_euler);
              _scale.set(cubeS, cubeS * 3.0, cubeS);
              _mat4.compose(_pos, _quat, _scale);
              this.pillarPool.main.setMatrixAt(plinthIdx, _mat4);
              if (drawOutlines) {
                this.pillarPool.outline.setMatrixAt(plinthIdx, _mat4);
              }
              plinthIdx++;
            } else if (arenaId === 'fog_desert' && tetraIdx < MAX_PROPS) {
              // Tetrahedron City: Triangular pyramids & hovering tetrahedra
              _pos.set(wx, 1.15 * spireH + 0.16 * sy, wz);
              _euler.set(0, rSpireRot * Math.PI * 2, 0);
              _quat.setFromEuler(_euler);
              _scale.set(spireW * 1.15, spireH, spireW * 1.15);
              _mat4.compose(_pos, _quat, _scale);
              this.tetraPropPool.main.setMatrixAt(tetraIdx, _mat4);
              if (drawOutlines) {
                this.tetraPropPool.outline.setMatrixAt(tetraIdx, _mat4);
              }
              tetraIdx++;
            } else if (arenaId === 'abyss' && torusIdx < MAX_PROPS) {
              // Torus Arena: Standing & tilted annular Torus arches
              const ringS = 0.72 + rSpireW * 0.62;
              _pos.set(wx, 1.25 * ringS + 0.24 * sy, wz);
              _euler.set(0.18, rSpireRot * Math.PI * 2, 0.12);
              _quat.setFromEuler(_euler);
              _scale.setScalar(ringS);
              _mat4.compose(_pos, _quat, _scale);
              this.torusPropPool.main.setMatrixAt(torusIdx, _mat4);
              if (drawOutlines) {
                this.torusPropPool.outline.setMatrixAt(torusIdx, _mat4);
              }
              torusIdx++;
            } else if (arenaId === 'hourglass_sanctum' && anchorIdx < MAX_PROPS) {
              // Les Gardiens du Temps: Floating temporal chronometer diamond hovering above hourglass steles
              const hgAnchorS = 0.78 + rSpireW * 0.65;
              _pos.set(wx, 2.95 + rSpireH * 0.85, wz);
              _euler.set(0.28, rSpireRot * Math.PI * 2, 0.22);
              _quat.setFromEuler(_euler);
              _scale.set(hgAnchorS * 0.85, hgAnchorS * 1.45, hgAnchorS * 0.85);
              _mat4.compose(_pos, _quat, _scale);
              this.anchorPool.main.setMatrixAt(anchorIdx, _mat4);
              if (drawOutlines) {
                this.anchorPool.outline.setMatrixAt(anchorIdx, _mat4);
              }
              anchorIdx++;
            } else if (spireIdx < MAX_PROPS) {
              // Octahedron Citadel / The Pylons: Tapered spires + Octahedron crystal anchors
              _pos.set(wx, 1.52 * spireH + 0.14 * sy, wz);
              _euler.set(0, rSpireRot * Math.PI * 2, 0);
              _quat.setFromEuler(_euler);
              _scale.set(spireW, spireH, spireW);
              _mat4.compose(_pos, _quat, _scale);
              this.spirePool.main.setMatrixAt(spireIdx, _mat4);
              if (drawOutlines) {
                this.spirePool.outline.setMatrixAt(spireIdx, _mat4);
              }
              spireIdx++;

              if (hash >= 10 && anchorIdx < MAX_PROPS && arenaId === 'colossal_island') {
                const rAnchS = cellRand(gx, gz, 173);
                const rAnchRot = cellRand(gx, gz, 197);
                const anchS = 0.85 + rAnchS * 0.78;
                _pos.set(wx, 3.55 * spireH + 0.14 * sy, wz);
                _euler.set(0.25 + rAnchS * 0.5, rAnchRot * Math.PI * 2, 0.2 + rSpireW * 0.4);
                _quat.setFromEuler(_euler);
                _scale.setScalar(anchS);
                _mat4.compose(_pos, _quat, _scale);
                this.anchorPool.main.setMatrixAt(anchorIdx, _mat4);
                if (drawOutlines) {
                  this.anchorPool.outline.setMatrixAt(anchorIdx, _mat4);
                }
                anchorIdx++;
              }
            }
          }
        }
      }
    }
    this.syncInstancedMesh(this.pillarPool.main, plinthIdx);
    this.syncInstancedMesh(this.pillarPool.outline, drawOutlines ? plinthIdx : 0);
    this.syncInstancedMesh(this.spirePool.main, spireIdx);
    this.syncInstancedMesh(this.spirePool.outline, drawOutlines ? spireIdx : 0);
    this.syncInstancedMesh(this.anchorPool.main, anchorIdx);
    this.syncInstancedMesh(this.anchorPool.outline, drawOutlines ? anchorIdx : 0);
    this.syncInstancedMesh(this.tetraPropPool.main, tetraIdx);
    this.syncInstancedMesh(this.tetraPropPool.outline, drawOutlines ? tetraIdx : 0);
    this.syncInstancedMesh(this.torusPropPool.main, torusIdx);
    this.syncInstancedMesh(this.torusPropPool.outline, drawOutlines ? torusIdx : 0);
    this.syncInstancedMesh(this.hourglassPropPool.main, hourglassIdx);
    this.syncInstancedMesh(this.hourglassPropPool.outline, drawOutlines ? hourglassIdx : 0);

    // Tall Monumental Column Clusters (Columns Zone — keep pillars 100% solid & stenciled so X-ray reveals the Tesseract behind them)
    if (arenaId === 'columns_zone') {
      const cols = getColumnsAround(cx, cz, 95, arenaSeed, this._columnsScratch);
      let colWrite = 0;
      for (let i = 0; i < cols.length && colWrite < 144; i++) {
        const c = cols[i];
        if (cullToIsoViewport && !this.isWorldVisible(c.x, c.z, c.halfSize * 1.6 + 1.0, c.height + 1.0)) {
          continue;
        }
        _pos.set(c.x, c.height * 0.5, c.z);
        _quat.identity();
        _scale.set(c.halfSize * 2, c.height, c.halfSize * 2);
        _mat4.compose(_pos, _quat, _scale);
        this.tallColumnPool.main.setMatrixAt(colWrite, _mat4);
        if (drawOutlines) {
          this.tallColumnPool.outline.setMatrixAt(colWrite, _mat4);
        }
        colWrite++;
      }
      this.syncInstancedMesh(this.tallColumnPool.main, colWrite);
      this.syncInstancedMesh(this.tallColumnPool.outline, drawOutlines ? colWrite : 0);
      this.syncInstancedMesh(this.tallColumnFadePool, 0);
    } else {
      this.syncPoolCounts(this.tallColumnPool, 0);
      this.syncInstancedMesh(this.tallColumnFadePool, 0);
    }

    // Solid Faction Monoliths (Tetrahedron Pyramids, Torus Sanctums, Octahedron Crystals)
    if (arenaId === 'fog_desert' || arenaId === 'abyss' || arenaId === 'colossal_island') {
      const mons = getArenaMonolithsAround(arenaId, cx, cz, 95, arenaSeed, this._monolithsScratch);
      let pyrWrite = 0;
      let torWrite = 0;
      let octWrite = 0;
      for (let i = 0; i < mons.length; i++) {
        const m = mons[i];
        if (cullToIsoViewport && !this.isWorldVisible(m.x, m.z, m.radius * 1.5 + 1.0, m.height + 1.0)) {
          continue;
        }
        _pos.set(m.x, 0, m.z);
        _euler.set(0, m.yaw, 0);
        _quat.setFromEuler(_euler);
        const sy = m.kind === 'torus_pillar' ? m.radius * 1.08 : m.height;
        _scale.set(m.radius, sy, m.radius);
        _mat4.compose(_pos, _quat, _scale);

        if (m.kind === 'pyramid' && pyrWrite < 96) {
          this.solidPyramidPool.main.setMatrixAt(pyrWrite, _mat4);
          if (drawOutlines) {
            this.solidPyramidPool.outline.setMatrixAt(pyrWrite, _mat4);
          }
          pyrWrite++;
        } else if (m.kind === 'torus_pillar' && torWrite < 96) {
          this.solidTorusPool.main.setMatrixAt(torWrite, _mat4);
          if (drawOutlines) {
            this.solidTorusPool.outline.setMatrixAt(torWrite, _mat4);
          }
          torWrite++;
        } else if (m.kind === 'octa_crystal' && octWrite < 96) {
          this.solidOctaPool.main.setMatrixAt(octWrite, _mat4);
          if (drawOutlines) {
            this.solidOctaPool.outline.setMatrixAt(octWrite, _mat4);
          }
          octWrite++;
        }
      }
      this.syncInstancedMesh(this.solidPyramidPool.main, pyrWrite);
      this.syncInstancedMesh(this.solidPyramidPool.outline, drawOutlines ? pyrWrite : 0);
      this.syncInstancedMesh(this.solidTorusPool.main, torWrite);
      this.syncInstancedMesh(this.solidTorusPool.outline, drawOutlines ? torWrite : 0);
      this.syncInstancedMesh(this.solidOctaPool.main, octWrite);
      this.syncInstancedMesh(this.solidOctaPool.outline, drawOutlines ? octWrite : 0);
    } else {
      this.syncPoolCounts(this.solidPyramidPool, 0);
      this.syncPoolCounts(this.solidTorusPool, 0);
      this.syncPoolCounts(this.solidOctaPool, 0);
    }
  }

  scheduleNextTick(cb: () => void): void {
    if (this.destroyed) return;
    if (!this.isSoftwareGl) {
      this.rafOrTimerId = requestAnimationFrame(cb);
      return;
    }

    if (this.contextLost) {
      this.rafOrTimerId = window.setTimeout(cb, 120);
      return;
    }

    const gl = this.renderer.getContext() as WebGL2RenderingContext | null;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.rafOrTimerId = window.setTimeout(cb, 80);
      return;
    }

    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.rafOrTimerId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.rafOrTimerId = window.setTimeout(cb, 80);
      }
    };
    this.rafOrTimerId = window.setTimeout(poll, 5);
  }

  public projectCoopLabels(engine: MonolithEngine, outLabels: ProjectedPlayerLabel[]): number {
    const coop = engine.config.coop;
    if (!coop) return 0;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w <= 0 || h <= 0) return 0;
    this.camera.updateMatrixWorld();

    let count = 0;
    const writeEntry = (
      slot: number,
      pseudo: string,
      wx: number,
      wy: number,
      wz: number,
      status: ProjectedPlayerLabel['status'],
      ghostRemainSec: number,
      hpPct: number,
      tetherPct: number,
      energyCss: string,
      isLocal: boolean
    ) => {
      _pos.set(wx, wy, wz).project(this.camera);
      const sx = (_pos.x * 0.5 + 0.5) * w;
      const sy = (-_pos.y * 0.5 + 0.5) * h;
      const visible = _pos.z <= 1 && sx >= -60 && sx <= w + 60 && sy >= -40 && sy <= h + 40;
      let target = outLabels[count];
      if (!target) {
        target = {
          slot,
          pseudo,
          screenX: sx,
          screenY: sy,
          visible,
          status,
          ghostRemainSec,
          hpPct,
          tetherPct,
          energyCss,
          isLocal,
        };
        outLabels[count] = target;
      } else {
        target.slot = slot;
        target.pseudo = pseudo;
        target.screenX = sx;
        target.screenY = sy;
        target.visible = visible;
        target.status = status;
        target.ghostRemainSec = ghostRemainSec;
        target.hpPct = hpPct;
        target.tetherPct = tetherPct;
        target.energyCss = energyCss;
        target.isLocal = isLocal;
      }
      count++;
    };

    const localHpPct = engine.maxHp > 0 ? Math.round((engine.hp / engine.maxHp) * 100) : 0;
    writeEntry(
      coop.slot,
      coop.pseudo,
      engine.playerX,
      2.65 * engine.playerScale,
      engine.playerZ,
      engine.getLocalCoopStatus(),
      engine.coopGhostTimer,
      localHpPct,
      Math.round(engine.coopTetherStrength * 25),
      getEnergyColorDef(engine.config.energyColorId).css,
      true
    );

    const remotes = engine.getRemotePlayers();
    for (let i = 0; i < remotes.length && count < 9; i++) {
      const r = remotes[i];
      if (!r.connected) continue;
      writeEntry(
        r.slot,
        r.pseudo,
        r.renderX,
        2.65,
        r.renderZ,
        r.status,
        r.ghostRemainSec,
        Math.round(r.hpPct),
        0,
        getEnergyColorDef(r.energyColorId).css,
        false
      );
    }
    return count;
  }

  dispose(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.rafOrTimerId);
    clearTimeout(this.rafOrTimerId);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.focusVisuals?.dispose();
    this.solarBeamVisuals?.dispose();
    this.kaleideodVisuals?.dispose();
    this.barrier3dVisuals?.dispose();
    this.rtScene?.dispose();
    this.tesseractEnvMap?.dispose();
    for (const g of this.disposableGeos) g.dispose();
    for (const m of this.disposableMats) m.dispose();
    this.floorTexCache.forEach((tex) => tex.dispose());
    this.floorTexCache.clear();
    this.bakedFlareTex?.dispose();
    this.bakedFlareTex = null;
    this.bakedFogNoiseTex?.dispose();
    this.bakedFogNoiseTex = null;
    this.sanctuaryMeritTex?.dispose();
    this.sanctuaryMeritTex = null;
    this.shadowTex.dispose();
    this.hollowShadowTex.dispose();
    this.toonGradient.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
    if (this.overlayCanvas.parentNode === this.container) {
      this.container.removeChild(this.overlayCanvas);
    }
  }
}
