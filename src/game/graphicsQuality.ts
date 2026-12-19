export type GraphicsQualityPreset = 'ultra_low' | 'low' | 'medium' | 'high';

export interface GraphicsQualityConfig {
  id: GraphicsQualityPreset;
  /** Maximum WebGL pixel ratio (desktop / mobile) */
  maxDprDesktop: number;
  maxDprMobile: number;
  /** Real-time directional shadow map (disabled automatically on software WebGL) */
  shadowsEnabled: boolean;
  shadowMapSize: number;
  /** Fullscreen post-processing render target (astigmatism, distortion pulse, chronos) */
  postProcessing: boolean;
  /** Enable 6-tap astigmatic halo streak inside post shader */
  astigmatism: boolean;
  /** Use pre-baked multi-channel optical flare texture (1 texture tap vs heavy procedural trig/exp) */
  bakedOpticalFlares: boolean;
  /** Use pre-baked seamless noise texture for atmospheric fog (fast on low/medium GPUs) */
  bakedFogNoise: boolean;
  /** Render the procedural Perlin FBM fog layer in all arenas (false = fog_desert only) */
  fogOverlayAllArenas: boolean;
  /** Render decorative architectural props (plinths, spires, anchors). Columns Zone columns always stay visible. */
  decorativeProps: 'full' | 'plinths_only' | 'off';
  /** Render BackSide ink outlines on standard enemies and Chimera crowns */
  enemyOutlines: boolean;
  /** Render BackSide ink outlines on physical disassembly shards */
  shardOutlines: boolean;
  /** Max shards rendered per geometry shape (cube/wedge/slab/prism) */
  maxShardsPerShape: number;
  /** Fraction of shards spawned by the simulation engine (saves CPU physics on low-end) */
  engineShardScale: number;
  /** Max optical starburst flares rendered per frame */
  maxFlares: number;
  /** Max critical hit popups rendered per frame & whether to allocate per-text gradients */
  maxCritPopups: number;
  critPopupGradients: boolean;
  /** Whether minor non-elite swarm enemies cast ground contact shadows */
  minorContactShadows: boolean;
  /** Floor texture anisotropic filtering cap */
  floorAnisotropy: number;
  /** Max shockwave rings rendered per frame */
  maxRings: number;
  /** Max weapon/motion trail segments rendered per frame */
  maxTrails: number;
  /** Render simplified 2-octave fog shader instead of 4-octave domain-warped FBM */
  fogLowOctave: boolean;
  /** Skip heavy per-pixel floor FBM & 14-step raymarching chasm shader (high keeps full detail) */
  simpleFloorShader: boolean;
  /** Minimum ms interval between 3D renders on ultra-low GPUs (0 = uncapped vsync) */
  minRenderIntervalMs: number;
  /** HUD React state sync cadence in milliseconds (higher saves main-thread CPU on ultra-low) */
  hudSyncMs: number;
}

export const GRAPHICS_QUALITY_ORDER: readonly GraphicsQualityPreset[] = [
  'ultra_low',
  'low',
  'medium',
  'high',
];

export const GRAPHICS_QUALITY_CONFIGS: Record<GraphicsQualityPreset, GraphicsQualityConfig> = {
  ultra_low: {
    id: 'ultra_low',
    maxDprDesktop: 0.78, // Upgraded clarity thanks to pre-baked optics & pre-compiled shaders
    maxDprMobile: 0.68,
    shadowsEnabled: false,
    shadowMapSize: 256,
    postProcessing: false,
    astigmatism: false,
    bakedOpticalFlares: true,
    bakedFogNoise: true,
    fogOverlayAllArenas: false,
    decorativeProps: 'plinths_only',
    enemyOutlines: true,
    shardOutlines: false,
    maxShardsPerShape: 14,
    engineShardScale: 0.25,
    maxFlares: 28,
    maxCritPopups: 4,
    critPopupGradients: false,
    minorContactShadows: false,
    floorAnisotropy: 1,
    maxRings: 12,
    maxTrails: 12,
    fogLowOctave: true,
    simpleFloorShader: true,
    minRenderIntervalMs: 0, // Uncapped smooth pacing (let GPU run freely without artificial 30 FPS jitter)
    hudSyncMs: 160,
  },
  low: {
    id: 'low',
    maxDprDesktop: 1.0, // Crisp native 1:1 sharpness on low-end GPUs with baked light halos
    maxDprMobile: 0.9,
    shadowsEnabled: false,
    shadowMapSize: 256,
    postProcessing: false,
    astigmatism: false,
    bakedOpticalFlares: true,
    bakedFogNoise: true,
    fogOverlayAllArenas: false,
    decorativeProps: 'plinths_only',
    enemyOutlines: true,
    shardOutlines: false,
    maxShardsPerShape: 28,
    engineShardScale: 0.45,
    maxFlares: 64,
    maxCritPopups: 8,
    critPopupGradients: false,
    minorContactShadows: false,
    floorAnisotropy: 2,
    maxRings: 22,
    maxTrails: 24,
    fogLowOctave: true,
    simpleFloorShader: true,
    minRenderIntervalMs: 0,
    hudSyncMs: 125,
  },
  medium: {
    id: 'medium',
    maxDprDesktop: 1.3, // Sharp high-DPI look with clean post-FX and baked optical halos
    maxDprMobile: 1.05,
    shadowsEnabled: false,
    shadowMapSize: 512,
    postProcessing: true,
    astigmatism: false, // Skips multi-tap horizontal blur; baked flare sprites keep crisp optical rays
    bakedOpticalFlares: true,
    bakedFogNoise: true,
    fogOverlayAllArenas: false,
    decorativeProps: 'full',
    enemyOutlines: true,
    shardOutlines: false,
    maxShardsPerShape: 56,
    engineShardScale: 0.75,
    maxFlares: 112,
    maxCritPopups: 18,
    critPopupGradients: false,
    minorContactShadows: false,
    floorAnisotropy: 2,
    maxRings: 40,
    maxTrails: 54,
    fogLowOctave: true,
    simpleFloorShader: true,
    minRenderIntervalMs: 0,
    hudSyncMs: 95,
  },
  high: {
    id: 'high',
    maxDprDesktop: 1.65, // Maximum cinematic fidelity without excessive fill-rate overhead
    maxDprMobile: 1.2,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    postProcessing: true,
    astigmatism: true, // Optimized anamorphic streaks & starburst halos (desktop)
    bakedOpticalFlares: false, // Full procedural per-pixel optical shaders
    bakedFogNoise: false,
    fogOverlayAllArenas: true,
    decorativeProps: 'full',
    enemyOutlines: true,
    shardOutlines: true,
    maxShardsPerShape: 120,
    engineShardScale: 1.0,
    maxFlares: 240,
    maxCritPopups: 36,
    critPopupGradients: true,
    minorContactShadows: true,
    floorAnisotropy: 4,
    maxRings: 72,
    maxTrails: 110,
    fogLowOctave: false,
    simpleFloorShader: false, // Full procedural raymarched chasm depth
    minRenderIntervalMs: 0,
    hudSyncMs: 85,
  },
};

export type GraphicsQualityChoice = 'auto' | GraphicsQualityPreset;

export const GRAPHICS_QUALITY_CHOICES: readonly GraphicsQualityChoice[] = [
  'auto',
  'high',
  'medium',
  'low',
  'ultra_low',
];

export const QUALITY_STORAGE_KEY = 'magic_geometry_graphics_quality';
export const QUALITY_CHOICE_STORAGE_KEY = 'magic_geometry_graphics_quality_choice';
export const GPU_BENCH_CACHE_STORAGE_KEY = 'magic_geometry_gpu_bench_v2';
const LEGACY_AUTO_DOWNGRADE_STORAGE_KEY = 'magic_geometry_auto_downgrade';

export interface GpuBenchmarkMetrics {
  avgFrameMs: number;
  p90FrameMs: number;
  isSoftwareGl: boolean;
  isMobile: boolean;
  hardwareCores?: number;
  deviceMemoryGb?: number;
  gpuFingerprint?: string;
}

export interface CachedGpuBenchmark {
  preset: GraphicsQualityPreset;
  avgFrameMs: number;
  p90FrameMs: number;
  gpuFingerprint: string;
  timestampMs: number;
}

export function isGraphicsQualityPreset(v: unknown): v is GraphicsQualityPreset {
  return v === 'ultra_low' || v === 'low' || v === 'medium' || v === 'high';
}

export function isGraphicsQualityChoice(v: unknown): v is GraphicsQualityChoice {
  return v === 'auto' || isGraphicsQualityPreset(v);
}

export function getLowerGraphicsQuality(
  current: GraphicsQualityPreset
): GraphicsQualityPreset | null {
  const idx = GRAPHICS_QUALITY_ORDER.indexOf(current);
  if (idx <= 0) return null;
  return GRAPHICS_QUALITY_ORDER[idx - 1];
}

export function getHigherGraphicsQuality(
  current: GraphicsQualityPreset,
  ceiling: GraphicsQualityPreset = 'high'
): GraphicsQualityPreset | null {
  const idx = GRAPHICS_QUALITY_ORDER.indexOf(current);
  const ceilIdx = GRAPHICS_QUALITY_ORDER.indexOf(ceiling);
  if (idx < 0 || idx >= ceilIdx || idx >= GRAPHICS_QUALITY_ORDER.length - 1) return null;
  return GRAPHICS_QUALITY_ORDER[idx + 1];
}

export function detectDefaultGraphicsQuality(
  isSoftwareGl = false,
  isMobile = false
): GraphicsQualityPreset {
  if (isSoftwareGl) return 'ultra_low';
  if (typeof navigator !== 'undefined') {
    const cores = navigator.hardwareConcurrency ?? 8;
    const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
    if (cores <= 2 || mem <= 2) return 'low';
    if (isMobile || cores <= 4 || mem <= 4) return 'medium';
  }
  return isMobile ? 'medium' : 'high';
}

/**
 * Maps real offscreen GPU stress-test timings (collected during the preparation screen)
 * to the most reliable starting quality preset.
 */
export function evaluateGpuBenchmark(metrics: GpuBenchmarkMetrics): GraphicsQualityPreset {
  if (metrics.isSoftwareGl) return 'ultra_low';
  const cores = metrics.hardwareCores ?? 8;
  const mem = metrics.deviceMemoryGb ?? 8;
  const avg = Math.max(0.5, metrics.avgFrameMs);
  const p90 = Math.max(avg, metrics.p90FrameMs);

  // Heavy GPU strain under synthetic combat stress pass
  if (avg >= 30 || p90 >= 42) {
    return 'ultra_low';
  }
  if (avg >= 17.5 || p90 >= 25 || cores <= 2 || mem <= 2) {
    return 'low';
  }
  // Comfortable 60 FPS headroom under load -> High on desktop, Medium/High on mobile
  if (avg <= 9.5 && p90 <= 14.5 && !metrics.isMobile) {
    return 'high';
  }
  if (avg <= 8.0 && p90 <= 12.0 && metrics.isMobile) {
    return 'high';
  }
  return 'medium';
}

export interface AutoQualityStepResult {
  nextDynamicScale: number | null;
  nextPreset: GraphicsQualityPreset | null;
  direction: 'down' | 'up' | null;
}

/**
 * Unified, hysteresis-protected Auto Quality runtime controller.
 * Active ONLY when qualityChoice === 'auto'. Manual presets never invoke this.
 *
 * Strategy:
 *  1) Smoothly modulates dynamic resolution scale (0.62..1.0) first so combat waves
 *     stay sharp and fluid without jarring visual pop-in.
 *  2) Drops one discrete preset only after 8 consecutive low-FPS seconds (< 31 FPS)
 *     when dynamic resolution is already near floor (<= 0.66), then restores sharpness
 *     (0.94) on the new lower preset with a 35s anti-yoyo cooldown.
 *  3) Recovers one discrete preset up to `ceiling` after 22 consecutive smooth seconds
 *     (>= 56 FPS) at full 1.0 resolution, with a 50s cooldown.
 */
export class AutoQualityController {
  private readonly fpsWindow: number[] = [];
  private bucketFrames = 0;
  private bucketSec = 0;
  private presetCooldownSec = 8.0;
  private ceiling: GraphicsQualityPreset = 'high';
  private lastPreset: GraphicsQualityPreset = 'medium';

  public reset(preset: GraphicsQualityPreset, ceiling: GraphicsQualityPreset = 'high'): void {
    this.fpsWindow.length = 0;
    this.bucketFrames = 0;
    this.bucketSec = 0;
    this.presetCooldownSec = 10.0;
    this.lastPreset = preset;
    this.ceiling = ceiling;
  }

  public setCeiling(ceiling: GraphicsQualityPreset): void {
    this.ceiling = ceiling;
  }

  public getCeiling(): GraphicsQualityPreset {
    return this.ceiling;
  }

  public clearWindow(): void {
    this.fpsWindow.length = 0;
    this.bucketFrames = 0;
    this.bucketSec = 0;
  }

  public feedFrame(
    rawFrameMs: number,
    currentPreset: GraphicsQualityPreset,
    currentDynamicScale: number
  ): AutoQualityStepResult {
    const noop: AutoQualityStepResult = {
      nextDynamicScale: null,
      nextPreset: null,
      direction: null,
    };
    if (rawFrameMs <= 0 || rawFrameMs >= 260) return noop;

    if (currentPreset !== this.lastPreset) {
      this.lastPreset = currentPreset;
      this.clearWindow();
      this.presetCooldownSec = Math.max(this.presetCooldownSec, 14.0);
    }

    const dtSec = rawFrameMs / 1000;
    if (this.presetCooldownSec > 0) {
      this.presetCooldownSec = Math.max(0, this.presetCooldownSec - dtSec);
    }

    this.bucketFrames += 1;
    this.bucketSec += dtSec;
    if (this.bucketSec < 1.0) return noop;

    const secFps = this.bucketFrames / this.bucketSec;
    this.bucketFrames = 0;
    this.bucketSec = 0;
    return this.feedSecondSample(secFps, currentPreset, currentDynamicScale);
  }

  public feedSecondSample(
    secFps: number,
    currentPreset: GraphicsQualityPreset,
    currentDynamicScale: number
  ): AutoQualityStepResult {
    const out: AutoQualityStepResult = {
      nextDynamicScale: null,
      nextPreset: null,
      direction: null,
    };

    this.fpsWindow.push(secFps);
    if (this.fpsWindow.length > 22) {
      this.fpsWindow.shift();
    }

    // 1. Continuous dynamic resolution smoothing (prioritizes sharpness while breaking out of 30 FPS VSync locks)
    if (this.fpsWindow.length >= 3) {
      let sum3 = 0;
      const start3 = this.fpsWindow.length - 3;
      for (let i = start3; i < this.fpsWindow.length; i++) sum3 += this.fpsWindow[i];
      const avg3 = sum3 / 3;
      if (avg3 < 46 && currentDynamicScale > 0.6) {
        const step = avg3 < 35 ? 0.075 : 0.035;
        out.nextDynamicScale = Math.max(0.6, Number((currentDynamicScale - step).toFixed(3)));
      } else if (avg3 >= 54 && currentDynamicScale < 1.0) {
        out.nextDynamicScale = Math.min(1.0, Number((currentDynamicScale + 0.025).toFixed(3)));
      }
    }

    // 2. Discrete downgrade after 5s sustained < 34 FPS once dynamic scale is near floor
    if (
      this.presetCooldownSec <= 0 &&
      this.fpsWindow.length >= 5 &&
      currentDynamicScale <= 0.72
    ) {
      let sum5 = 0;
      let low5 = 0;
      const start5 = this.fpsWindow.length - 5;
      for (let i = start5; i < this.fpsWindow.length; i++) {
        const v = this.fpsWindow[i];
        sum5 += v;
        if (v < 35) low5++;
      }
      if (sum5 / 5 < 34 && low5 >= 4) {
        const lower = getLowerGraphicsQuality(currentPreset);
        if (lower) {
          this.lastPreset = lower;
          this.clearWindow();
          this.presetCooldownSec = 28.0;
          return {
            nextPreset: lower,
            nextDynamicScale: 0.94,
            direction: 'down',
          };
        }
      }
    }

    // 3. Discrete recovery after 22s sustained >= 56 FPS at full sharpness
    if (
      this.presetCooldownSec <= 0 &&
      this.fpsWindow.length === 22 &&
      currentDynamicScale >= 0.99 &&
      currentPreset !== this.ceiling
    ) {
      let sum22 = 0;
      let high22 = 0;
      for (let i = 0; i < 22; i++) {
        const v = this.fpsWindow[i];
        sum22 += v;
        if (v >= 54) high22++;
      }
      if (sum22 / 22 >= 56 && high22 >= 19) {
        const higher = getHigherGraphicsQuality(currentPreset, this.ceiling);
        if (higher) {
          this.lastPreset = higher;
          this.clearWindow();
          this.presetCooldownSec = 50.0;
          return {
            nextPreset: higher,
            nextDynamicScale: 1.0,
            direction: 'up',
          };
        }
      }
    }

    return out;
  }
}

export function loadCachedGpuBenchmark(gpuFingerprint: string): CachedGpuBenchmark | null {
  if (typeof window === 'undefined' || !gpuFingerprint) return null;
  try {
    const raw = localStorage.getItem(GPU_BENCH_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedGpuBenchmark>;
    if (
      !parsed ||
      !isGraphicsQualityPreset(parsed.preset) ||
      typeof parsed.avgFrameMs !== 'number' ||
      typeof parsed.p90FrameMs !== 'number' ||
      parsed.gpuFingerprint !== gpuFingerprint ||
      typeof parsed.timestampMs !== 'number'
    ) {
      return null;
    }
    // Re-validate cache every 14 days
    if (Date.now() - parsed.timestampMs > 14 * 24 * 60 * 60 * 1000) return null;
    return parsed as CachedGpuBenchmark;
  } catch {
    return null;
  }
}

export function saveCachedGpuBenchmark(entry: CachedGpuBenchmark): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(GPU_BENCH_CACHE_STORAGE_KEY, JSON.stringify(entry));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearCachedGpuBenchmark(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(GPU_BENCH_CACHE_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function hasSavedGraphicsQuality(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return isGraphicsQualityPreset(localStorage.getItem(QUALITY_STORAGE_KEY));
  } catch {
    return false;
  }
}

export function loadSavedGraphicsQuality(): GraphicsQualityPreset {
  if (typeof window !== 'undefined') {
    const raw = localStorage.getItem(QUALITY_STORAGE_KEY);
    if (isGraphicsQualityPreset(raw)) return raw;
    return detectDefaultGraphicsQuality(false, false);
  }
  return 'high';
}

export function saveGraphicsQuality(preset: GraphicsQualityPreset): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(QUALITY_STORAGE_KEY, preset);
  }
}

export function loadSavedQualityChoice(): GraphicsQualityChoice {
  if (typeof window !== 'undefined') {
    // Clean up legacy redundant auto-downgrade key on read
    try {
      if (localStorage.getItem(LEGACY_AUTO_DOWNGRADE_STORAGE_KEY) !== null) {
        localStorage.removeItem(LEGACY_AUTO_DOWNGRADE_STORAGE_KEY);
      }
    } catch {
      // Ignore
    }
    const raw = localStorage.getItem(QUALITY_CHOICE_STORAGE_KEY);
    if (isGraphicsQualityChoice(raw)) return raw;
    return 'auto';
  }
  return 'auto';
}

export function saveQualityChoice(choice: GraphicsQualityChoice): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(QUALITY_CHOICE_STORAGE_KEY, choice);
  }
}

export type DynamicCameraMode = 'dynamic' | 'cinematic' | 'fixed';

export const CAMERA_MODES_ORDER: readonly DynamicCameraMode[] = [
  'dynamic',
  'cinematic',
  'fixed',
];

export const CAMERA_MODE_STORAGE_KEY = 'magic_geometry_camera_mode';

export function isDynamicCameraMode(v: unknown): v is DynamicCameraMode {
  return v === 'dynamic' || v === 'cinematic' || v === 'fixed';
}

export function loadSavedCameraMode(): DynamicCameraMode {
  if (typeof window !== 'undefined') {
    const raw = localStorage.getItem(CAMERA_MODE_STORAGE_KEY);
    if (isDynamicCameraMode(raw)) return raw;
  }
  return 'dynamic';
}

export function saveCameraMode(mode: DynamicCameraMode): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(CAMERA_MODE_STORAGE_KEY, mode);
  }
}
