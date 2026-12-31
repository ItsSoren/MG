import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  KILL_PROGRESSION_TIERS,
  MAX_MISSION_TIER,
} from '../game/progression';
import { MISSION_TIERS } from '../game/missions';
import type { EnemyKind } from '../game/types';
import { gameAudio } from '../game/sound';
import { PolygonBadge } from './PolygonUi';

export interface GameOverKillShowcaseProps {
  runKills: number;
  killsByKind?: Partial<Record<EnemyKind, number>>;
  completedTier: number;
  showcaseTier?: number;
  previousTierPct?: number;
  newTierPct?: number;
  previousEquivKills?: number;
  newEquivKills?: number;
  targetEquivKills?: number;
  completedTiersInRun?: number[];
  lang: 'fr' | 'en';
  onClaimMissionTiers?: (tiers: number[]) => void;
  claimableMissionTiers?: number[];
  onOpenRoadmap?: () => void;
}

type ShowcaseShapeKind =
  | 'cube'
  | 'tetrahedron'
  | 'torus'
  | 'octahedron'
  | 'pylon'
  | 'hourglass'
  | 'boss';

function getShowcaseShape(kind: string): ShowcaseShapeKind {
  if (kind.startsWith('cube')) return 'cube';
  if (kind.startsWith('tetra')) return 'tetrahedron';
  if (kind.startsWith('torus')) return 'torus';
  if (kind.startsWith('octa') || kind === 'prism_turret') return 'octahedron';
  if (kind.startsWith('pylon') || kind === 'obelisk_colossus' || kind === 'chrono_sentinel') return 'pylon';
  if (kind.startsWith('chrono_')) return 'hourglass';
  if (kind.startsWith('boss') || kind.startsWith('colossus')) return 'boss';
  return 'cube';
}

interface ParticleTrack {
  group: THREE.Group;
  kind: ShowcaseShapeKind;
  startPos: THREE.Vector3;
  controlPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  delaySec: number;
  spawnDurationSec: number;
  idleDurationSec: number;
  flightDurationSec: number;
  rotSpeed: THREE.Vector3;
  baseScale: number;
  impacted: boolean;
  isAmbientGuard: boolean;
  orbitAngle: number;
  orbitSpeed: number;
  orbitSide: number;
}

// Reusable math scratchpads outside render loop for zero GC
const _tempPos = new THREE.Vector3();

let _cachedIsSoftwareGl: boolean | null = null;
function detectSoftwareGl(): boolean {
  if (_cachedIsSoftwareGl !== null) return _cachedIsSoftwareGl;
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) {
      _cachedIsSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    _cachedIsSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    _cachedIsSoftwareGl = true;
  }
  return _cachedIsSoftwareGl;
}

function buildOutlinedTrophyGroup(
  geom: THREE.BufferGeometry,
  edgeGeom: THREE.EdgesGeometry,
  fillMat: THREE.Material,
  edgeMat: THREE.LineBasicMaterial
): THREE.Group {
  const group = new THREE.Group();
  const fill = new THREE.Mesh(geom, fillMat);
  const edges = new THREE.LineSegments(edgeGeom, edgeMat);
  edges.scale.setScalar(1.015);
  group.add(fill);
  group.add(edges);
  return group;
}

export const GameOverKillShowcase: React.FC<GameOverKillShowcaseProps> = ({
  runKills,
  killsByKind,
  completedTier,
  showcaseTier,
  previousTierPct = 0,
  newTierPct,
  previousEquivKills = 0,
  newEquivKills,
  targetEquivKills,
  completedTiersInRun = [],
  lang,
  onClaimMissionTiers,
  claimableMissionTiers = [],
  onOpenRoadmap,
}) => {
  const isFr = lang === 'fr';
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);

  const isMaxTier = completedTier >= MAX_MISSION_TIER;
  const resolvedTier = Math.max(
    1,
    Math.min(MAX_MISSION_TIER, showcaseTier ?? (isMaxTier ? MAX_MISSION_TIER : completedTier + 1))
  );
  const resolvedMissionDef = MISSION_TIERS[resolvedTier - 1];
  const resolvedTargetEquiv = Math.max(
    1,
    targetEquivKills ?? KILL_PROGRESSION_TIERS[resolvedTier - 1]?.requiredKills ?? 5_000
  );
  const resolvedPrevEquiv = Math.max(0, Math.min(resolvedTargetEquiv, previousEquivKills));
  const resolvedNewEquiv = Math.max(
    resolvedPrevEquiv,
    Math.min(resolvedTargetEquiv, newEquivKills ?? resolvedPrevEquiv)
  );
  const resolvedPrevPct = Math.max(0, Math.min(100, previousTierPct));
  const resolvedNewPct = Math.max(
    0,
    Math.min(100, newTierPct ?? (isMaxTier ? 100 : resolvedPrevPct))
  );

  const [displayedRunKills, setDisplayedRunKills] = useState<number>(runKills);
  const [displayedEquivKills, setDisplayedEquivKills] = useState<number>(resolvedPrevEquiv);
  const [displayedPct, setDisplayedPct] = useState<number>(resolvedPrevPct);
  const [activeCompletedTierNum, setActiveCompletedTierNum] = useState<number | null>(null);
  const [impactFlash, setImpactFlash] = useState<boolean>(false);

  const prefersReducedMotion = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  const playedTierAudioRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    const container = containerRef.current;
    const mount = canvasMountRef.current;
    if (!container || !mount) return;

    if (prefersReducedMotion) {
      setDisplayedRunKills(runKills);
      setDisplayedEquivKills(resolvedNewEquiv);
      setDisplayedPct(resolvedNewPct);
      if (completedTiersInRun.length > 0) {
        setActiveCompletedTierNum(completedTiersInRun[completedTiersInRun.length - 1]);
      }
      return;
    }

    const initialW = Math.max(240, mount.clientWidth || container.clientWidth || 440);
    const initialH = Math.max(96, mount.clientHeight || 124);

    const isSoftwareGl = detectSoftwareGl();

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, initialW / initialH, 0.1, 100);
    camera.position.set(0, 0, 6.2);

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(initialW, initialH);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    mount.appendChild(renderer.domElement);

    const ambientLight = new THREE.AmbientLight(0xffffff, 1.85);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 2.2);
    dirLight.position.set(4, 7, 9);
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 1.2);
    rimLight.position.set(-5, -4, 4);
    scene.add(rimLight);

    const geometries: Record<ShowcaseShapeKind, THREE.BufferGeometry> = {
      cube: new THREE.BoxGeometry(0.42, 0.42, 0.42),
      tetrahedron: new THREE.TetrahedronGeometry(0.39),
      torus: new THREE.TorusGeometry(0.28, 0.1, 8, 16),
      octahedron: new THREE.OctahedronGeometry(0.36),
      pylon: new THREE.CylinderGeometry(0.16, 0.27, 0.52, 6),
      hourglass: new THREE.OctahedronGeometry(0.38, 0),
      boss: new THREE.DodecahedronGeometry(0.48),
    };

    const edgeGeometries: Record<ShowcaseShapeKind, THREE.EdgesGeometry> = {
      cube: new THREE.EdgesGeometry(geometries.cube, 20),
      tetrahedron: new THREE.EdgesGeometry(geometries.tetrahedron, 20),
      torus: new THREE.EdgesGeometry(geometries.torus, 24),
      octahedron: new THREE.EdgesGeometry(geometries.octahedron, 20),
      pylon: new THREE.EdgesGeometry(geometries.pylon, 20),
      hourglass: new THREE.EdgesGeometry(geometries.hourglass, 20),
      boss: new THREE.EdgesGeometry(geometries.boss, 20),
    };

    // High-contrast vibrant 3D specimen materials so every shape pops clearly on the dark stage
    const materials: Record<ShowcaseShapeKind, THREE.Material> = {
      cube: new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0x4c0519, roughness: 0.35, metalness: 0.15 }),
      tetrahedron: new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x451a03, roughness: 0.35, metalness: 0.15 }),
      torus: new THREE.MeshStandardMaterial({ color: 0xa78bfa, emissive: 0x2e1065, roughness: 0.35, metalness: 0.15 }),
      octahedron: new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x082f49, roughness: 0.35, metalness: 0.15 }),
      pylon: new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x022c22, roughness: 0.35, metalness: 0.15 }),
      hourglass: new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0x451a03, roughness: 0.32, metalness: 0.25 }),
      boss: new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0x713f12, roughness: 0.28, metalness: 0.3 }),
    };

    const inkEdgeMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.55,
    });

    const enemyDistribution: ShowcaseShapeKind[] = [];
    if (killsByKind && Object.keys(killsByKind).length > 0) {
      for (const [k, count] of Object.entries(killsByKind)) {
        if (count && count > 0) {
          const shape = getShowcaseShape(k);
          const weight = Math.max(1, Math.min(20, Math.round(count / 5)));
          for (let w = 0; w < weight; w++) {
            enemyDistribution.push(shape);
          }
        }
      }
    }
    if (enemyDistribution.length === 0) {
      enemyDistribution.push('cube', 'tetrahedron', 'octahedron', 'hourglass');
    }

    // Tasteful outer-margin specimens (6–22 burst trophies + 4 continuous ambient guards)
    const burstCount =
      runKills <= 0
        ? 0
        : Math.max(6, Math.min(isSoftwareGl ? 12 : 22, Math.round(runKills / 4)));
    const ambientCount = 4;
    const totalMeshes = burstCount + ambientCount;

    const particles: ParticleTrack[] = [];
    const animationTotalSec = 2.0;

    for (let i = 0; i < totalMeshes; i++) {
      const isAmbientGuard = i >= burstCount;
      const kind = enemyDistribution[i % enemyDistribution.length] || 'cube';
      const group = buildOutlinedTrophyGroup(
        geometries[kind],
        edgeGeometries[kind],
        materials[kind],
        inkEdgeMat
      );
      group.scale.setScalar(isAmbientGuard ? 0.82 : 0);
      scene.add(group);

      // Deterministic golden-angle dispersion along outer left/right vertical lanes (-1.6 to +2.8)
      const side = i % 2 === 0 ? -1 : 1;
      const slotIdx = Math.floor(i / 2);
      const goldenY = ((i * 0.61803398875) % 1);
      const goldenX = ((slotIdx * 0.38196601125 + 0.17) % 1);
      const laneProgress = isAmbientGuard
        ? ((i - burstCount) / ambientCount) * Math.PI * 2
        : (i / Math.max(1, burstCount)) * Math.PI * 2;
      const startX = side * (1.2 + goldenX * 3.1);
      const startY = 1.65 - goldenY * 1.45;
      const startZ = -0.2 + ((i * 0.29) % 1) * 0.5;

      const controlX = startX * 0.68 + side * 0.4;
      const controlY = startY + 0.55 + goldenX * 0.35;
      const controlZ = 0.75;

      const barX = -3.0 + ((i + 0.5) / Math.max(1, burstCount || 1)) * 6.0;
      const barY = -2.25;
      const barZ = 0.1;

      const delaySec = isAmbientGuard ? 0 : (i / Math.max(1, burstCount)) * 1.25;
      const spawnDurationSec = 0.2;
      const idleDurationSec = 0.24 + goldenX * 0.24;
      const flightDurationSec = 0.56 + goldenY * 0.18;

      particles.push({
        group,
        kind,
        startPos: new THREE.Vector3(startX, startY, startZ),
        controlPos: new THREE.Vector3(controlX, controlY, controlZ),
        targetPos: new THREE.Vector3(barX, barY, barZ),
        delaySec,
        spawnDurationSec,
        idleDurationSec,
        flightDurationSec,
        rotSpeed: new THREE.Vector3(
          (goldenX - 0.5) * 2.6,
          (goldenY - 0.5) * 3.0,
          (((i * 0.7548776) % 1) - 0.5) * 2.2
        ),
        baseScale: kind === 'boss' ? 1.05 : 0.82 + (goldenX - 0.5) * 0.2,
        impacted: false,
        isAmbientGuard,
        orbitAngle: laneProgress,
        orbitSpeed: side * (0.34 + (i % 2) * 0.12),
        orbitSide: side,
      });
    }

    let animId = 0;
    let isDisposed = false;
    let flashTimeoutId: number | null = null;
    let lastFlashAtMs = 0;
    let lastShownRun = -1;
    let lastShownCareer = -1;
    let totalElapsedSec = 0;
    let impactsCount = 0;
    let lastFrameMs = performance.now();
    let softGlAccum = 0;
    let idleAccum = 0;
    let lastCounterFlushMs = -40;
    let flushedFinal = false;

    setDisplayedRunKills(0);
    setDisplayedEquivKills(resolvedPrevEquiv);
    setDisplayedPct(resolvedPrevPct);

    const animate = (nowMs: number) => {
      if (isDisposed) return;
      const rawDt = Math.max(0, Math.min((nowMs - lastFrameMs) / 1000, 0.1));
      lastFrameMs = nowMs;

      const isIdleAmbient = totalElapsedSec >= animationTotalSec;
      let dt = Math.max(0.001, rawDt);

      if (isSoftwareGl) {
        softGlAccum += rawDt;
        const minInterval = isIdleAmbient ? 0.066 : 1 / 28;
        if (softGlAccum < minInterval) {
          animId = requestAnimationFrame(animate);
          return;
        }
        totalElapsedSec += softGlAccum;
        dt = Math.max(0.001, softGlAccum);
        softGlAccum = 0;
      } else if (isIdleAmbient) {
        idleAccum += rawDt;
        if (idleAccum < 0.066) {
          animId = requestAnimationFrame(animate);
          return;
        }
        totalElapsedSec += idleAccum;
        dt = Math.max(0.001, idleAccum);
        idleAccum = 0;
      } else {
        totalElapsedSec += rawDt;
      }

      const counterProgress = Math.max(0, Math.min(1, totalElapsedSec / animationTotalSec));
      const easedProgress = 1 - Math.pow(1 - counterProgress, 3);
      const currentRunKills =
        counterProgress >= 1 ? runKills : Math.round(runKills * easedProgress);
      const currentEquivKills =
        counterProgress >= 1
          ? resolvedNewEquiv
          : Math.round(resolvedPrevEquiv + (resolvedNewEquiv - resolvedPrevEquiv) * easedProgress);
      const currentPct =
        counterProgress >= 1
          ? resolvedNewPct
          : resolvedPrevPct + (resolvedNewPct - resolvedPrevPct) * easedProgress;

      const shouldFlushFinal = counterProgress >= 1 && !flushedFinal;
      if (shouldFlushFinal || (!flushedFinal && nowMs - lastCounterFlushMs >= 40)) {
        let didFlush = false;
        if (currentRunKills !== lastShownRun || shouldFlushFinal) {
          lastShownRun = currentRunKills;
          setDisplayedRunKills(currentRunKills);
          didFlush = true;
        }
        if (currentEquivKills !== lastShownCareer || shouldFlushFinal) {
          lastShownCareer = currentEquivKills;
          setDisplayedEquivKills(currentEquivKills);
          setDisplayedPct(shouldFlushFinal ? resolvedNewPct : currentPct);
          didFlush = true;
        }
        if (didFlush) {
          lastCounterFlushMs = nowMs;
        }
        if (shouldFlushFinal) {
          flushedFinal = true;
        }
      }

      if (completedTiersInRun.length > 0 && counterProgress >= 0.85) {
        const topTier = completedTiersInRun[completedTiersInRun.length - 1];
        if (!playedTierAudioRef.current.has(topTier)) {
          playedTierAudioRef.current.add(topTier);
          setActiveCompletedTierNum(topTier);
          gameAudio.playLevelUp();
        }
      }

      // Compute visible horizontal spread based on current camera aspect so shapes frame mobile & desktop cleanly
      const halfFrustumH = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * camera.position.z;
      const halfFrustumW = halfFrustumH * camera.aspect;
      const marginX = Math.max(2.9, halfFrustumW * 0.82);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        if (p.isAmbientGuard) {
          const phase = totalElapsedSec * p.orbitSpeed + p.orbitAngle;
          const x = p.orbitSide * (marginX + Math.sin(phase) * 0.22);
          const y = 0.6 + Math.cos(phase * 0.9) * 1.65;
          const z = -0.35 + Math.sin(phase * 0.7) * 0.35;
          p.group.position.set(x, y, z);
          p.group.scale.setScalar(0.8);
          p.group.rotation.x += dt * 0.85;
          p.group.rotation.y += dt * 1.15;
          continue;
        }

        if (totalElapsedSec < p.delaySec) {
          p.group.scale.setScalar(0);
          continue;
        }

        const localTime = totalElapsedSec - p.delaySec;
        if (localTime < p.spawnDurationSec) {
          const t = localTime / p.spawnDurationSec;
          const s = Math.sin(t * Math.PI * 0.5) * (1.12 * p.baseScale);
          p.group.scale.setScalar(s);
          p.group.position.set(
            p.orbitSide * Math.min(marginX, Math.abs(p.startPos.x)),
            p.startPos.y,
            p.startPos.z
          );
          p.group.rotation.x += p.rotSpeed.x * dt;
          p.group.rotation.y += p.rotSpeed.y * dt;
          continue;
        }

        const idleTime = localTime - p.spawnDurationSec;
        if (idleTime < p.idleDurationSec) {
          const idleRatio = idleTime / p.idleDurationSec;
          p.group.scale.setScalar(p.baseScale * (1 + 0.08 * Math.sin(idleRatio * Math.PI * 2)));
          p.group.position.set(
            p.orbitSide * Math.min(marginX, Math.abs(p.startPos.x)),
            p.startPos.y + Math.sin(idleRatio * Math.PI * 4) * 0.1,
            p.startPos.z
          );
          p.group.rotation.x += p.rotSpeed.x * dt;
          p.group.rotation.y += p.rotSpeed.y * dt;
          continue;
        }

        const flightTime = idleTime - p.idleDurationSec;
        if (flightTime < p.flightDurationSec) {
          const t = flightTime / p.flightDurationSec;
          const tEased = t * t * t; // Crisp accelerating dive with subtle peps
          const invT = 1 - tEased;
          const w0 = invT * invT;
          const w1 = 2 * invT * tEased;
          const w2 = tEased * tEased;

          const sx = p.orbitSide * Math.min(marginX, Math.abs(p.startPos.x));
          const cx = p.orbitSide * Math.min(marginX * 1.04, Math.abs(p.controlPos.x));
          // Dynamically target the progress bar's live leading fill edge (with subtle jitter)
          const tipRatio = Math.max(0.06, Math.min(0.94, currentPct / 100));
          const tipWorldX = (-halfFrustumW + tipRatio * halfFrustumW * 2) * 0.96;
          const targetX = tipWorldX * 0.8 + p.targetPos.x * 0.2;
          _tempPos.set(
            w0 * sx + w1 * cx + w2 * targetX,
            w0 * p.startPos.y + w1 * p.controlPos.y + w2 * p.targetPos.y,
            w0 * p.startPos.z + w1 * p.controlPos.z + w2 * p.targetPos.z
          );
          p.group.position.copy(_tempPos);
          // Brief swell at launch tapering sharply into the bar edge
          const popScale = t < 0.18 ? 1 + (t / 0.18) * 0.18 : 1.18 - ((t - 0.18) / 0.82) * 0.88;
          p.group.scale.setScalar(p.baseScale * popScale);
          p.group.rotation.x += p.rotSpeed.x * dt * (1.6 + t * 2.2);
          p.group.rotation.y += p.rotSpeed.y * dt * (1.6 + t * 2.2);
          continue;
        }

        if (!p.impacted) {
          p.impacted = true;
          p.group.scale.setScalar(0);
          impactsCount++;
          if (nowMs - lastFlashAtMs > 120) {
            lastFlashAtMs = nowMs;
            setImpactFlash(true);
            if (flashTimeoutId !== null) window.clearTimeout(flashTimeoutId);
            flashTimeoutId = window.setTimeout(() => {
              if (!isDisposed) setImpactFlash(false);
            }, 90);
          }
          if (impactsCount % 8 === 1) {
            gameAudio.playPickup(Math.min(5, Math.floor(impactsCount / 8)));
          }
        }
      }

      renderer.render(scene, camera);
      animId = requestAnimationFrame(animate);
    };

    animId = requestAnimationFrame(animate);

    const handleResize = () => {
      if (isDisposed || !mount) return;
      const w = Math.max(240, mount.clientWidth);
      const h = Math.max(96, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(mount);
    window.addEventListener('resize', handleResize);

    return () => {
      isDisposed = true;
      cancelAnimationFrame(animId);
      if (flashTimeoutId !== null) window.clearTimeout(flashTimeoutId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);

      for (const p of particles) {
        scene.remove(p.group);
      }
      for (const geom of Object.values(geometries)) {
        geom.dispose();
      }
      for (const edgeGeom of Object.values(edgeGeometries)) {
        edgeGeom.dispose();
      }
      for (const mat of Object.values(materials)) {
        mat.dispose();
      }
      inkEdgeMat.dispose();
      renderer.dispose();
      if (mount.contains(renderer.domElement)) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [
    runKills,
    killsByKind,
    resolvedPrevEquiv,
    resolvedNewEquiv,
    resolvedPrevPct,
    resolvedNewPct,
    completedTiersInRun,
    prefersReducedMotion,
  ]);

  const activeBannerDef = activeCompletedTierNum ? MISSION_TIERS[activeCompletedTierNum - 1] : null;
  const bonusDef = KILL_PROGRESSION_TIERS[resolvedTier - 1];
  const progressPct = Math.max(0, Math.min(100, Number(displayedPct) || 0));

  return (
    <div
      ref={containerRef}
      className="relative w-full rounded-none bg-[#F7F7F5] border-[2.5px] border-[#0E0E10] shadow-[0_3px_0_#0E0E10] text-[#0E0E10] overflow-hidden select-none"
    >
      {/* Crisp architectural top hairline */}
      <div className="h-[3px] w-full bg-[#0E0E10] flex pointer-events-none" aria-hidden="true">
        <div className="w-16 h-full bg-[#BE123C]" />
        <div className="w-8 h-full bg-[#D97706]" />
      </div>

      {/* Dedicated open 3D stage: crisp dark blueprint backdrop so flying polygons are ALWAYS 100% visible */}
      <div className="relative w-full h-[126px] sm:h-[144px] bg-[#0F1117] border-b-2 border-[#0E0E10] overflow-hidden">
        {/* Subtle coordinate drafting grid */}
        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.18) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
          aria-hidden="true"
        />

        {/* Foreground 3D Specimen Canvas — sits cleanly OVER the dark stage and drains straight down into the progress bar */}
        <div
          ref={canvasMountRef}
          className="absolute inset-0 z-20 pointer-events-none overflow-hidden"
          aria-hidden="true"
        />

        {/* Compact centered run counter floating subtly with clean legibility */}
        <div className="relative z-10 h-full flex flex-col items-center justify-center text-center px-3 pointer-events-none">
          <div className="text-[10px] font-mono font-extrabold uppercase tracking-[0.16em] text-[#CBD5E1]">
            {isFr ? 'Éliminations de la partie' : 'Run Enemies Slain'}
          </div>
          <div
            className="font-mono text-4xl sm:text-5xl font-black tabular-nums tracking-tight text-[#FFFFFF] leading-none mt-1"
            style={{ textShadow: '0 2px 10px rgba(0,0,0,0.85)' }}
          >
            {displayedRunKills.toLocaleString(isFr ? 'fr-FR' : 'en-US')}
          </div>
        </div>
      </div>

      {/* Clean Progress Bar flush against bottom of the 3D stage with subtle drafting ticks, two-tone gain & leading-edge glint */}
      <div
        className={`relative w-full h-4 bg-[#E4E4E7] border-b-2 border-[#0E0E10] overflow-hidden transition-colors duration-150 ${
          impactFlash ? 'bg-[#FEF3C7]' : ''
        }`}
      >
        {/* Previous progress base segment */}
        <div
          className="absolute inset-y-0 left-0 bg-[#9F1239]"
          style={{ width: `${Math.min(progressPct, resolvedPrevPct).toFixed(1)}%` }}
        />
        {/* Animated run-gain segment */}
        <div
          className={`absolute inset-y-0 left-0 transition-[width,background-color] duration-150 ease-out ${
            impactFlash ? 'bg-[#F59E0B]' : 'bg-[#E11D48]'
          }`}
          style={{ width: `${progressPct.toFixed(1)}%` }}
        >
          {/* Razor-sharp living leading-edge spark */}
          {progressPct > 0.5 && progressPct < 100 && (
            <div
              className={`absolute inset-y-0 right-0 transition-all duration-100 ${
                impactFlash
                  ? 'w-[4px] bg-[#FFFFFF] shadow-[0_0_10px_#FDE047]'
                  : 'w-[2px] bg-[#FFE4E6]'
              }`}
              aria-hidden="true"
            />
          )}
        </div>
        {/* Fine architectural quarter tick marks */}
        <div className="absolute inset-y-0 left-1/4 w-[1px] bg-[#0E0E10]/20 pointer-events-none" aria-hidden="true" />
        <div className="absolute inset-y-0 left-1/2 w-[1px] bg-[#0E0E10]/28 pointer-events-none" aria-hidden="true" />
        <div className="absolute inset-y-0 left-3/4 w-[1px] bg-[#0E0E10]/20 pointer-events-none" aria-hidden="true" />
      </div>

      {/* Single clean Tier Info & Actions Section (zero redundant numbers, zero text overlap) */}
      <div className="p-3 sm:p-4 space-y-2.5">
        {activeBannerDef && (
          <div className="w-full px-3 py-2 bg-[#FEFCE8] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[9.5px] font-mono font-black uppercase tracking-wider text-[#B45309]">
                {isFr ? 'PALIER COMPLÉTÉ' : 'TIER COMPLETED'}
              </div>
              <div className="text-xs font-extrabold text-[#0E0E10] truncate">
                {isFr
                  ? `Palier ${activeBannerDef.tier} · ${activeBannerDef.titleFr}`
                  : `Tier ${activeBannerDef.tier} · ${activeBannerDef.titleEn}`}
              </div>
            </div>
            <PolygonBadge
              amount={activeBannerDef.polygonReward}
              variant="reward"
              size="xs"
              lang={lang}
              className="shrink-0"
            />
          </div>
        )}

        <div className="flex items-center justify-between gap-2 font-mono">
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <span className="px-1.5 py-0.5 bg-[#0E0E10] text-[#FFFFFF] font-black text-[10px] shrink-0">
              {isFr ? `PALIER ${resolvedTier}/${MAX_MISSION_TIER}` : `TIER ${resolvedTier}/${MAX_MISSION_TIER}`}
            </span>
            <span className="text-xs font-extrabold text-[#0E0E10] leading-tight truncate">
              {resolvedMissionDef
                ? isFr
                  ? resolvedMissionDef.titleFr
                  : resolvedMissionDef.titleEn
                : isFr
                  ? 'Initié'
                  : 'Initiate'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
            {!isMaxTier && resolvedNewPct > resolvedPrevPct + 0.05 && (
              <span
                className={`px-1.5 py-0.5 text-[10px] font-black border border-[#0E0E10] transition-colors duration-150 ${
                  impactFlash ? 'bg-[#FEF08A] text-[#0E0E10]' : 'bg-[#FFF1F2] text-[#BE123C]'
                }`}
              >
                +{(resolvedNewPct - resolvedPrevPct).toFixed(1)}%
              </span>
            )}
            <span className="text-[#BE123C] text-xs font-black">
              {isMaxTier ? '100%' : `${progressPct.toFixed(1)}%`}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] font-mono text-[#52545A] tabular-nums">
          <span className="font-bold text-[#18181B]">
            {isMaxTier
              ? isFr
                ? 'Tous les paliers complétés'
                : 'All tiers completed'
              : `${displayedEquivKills.toLocaleString(isFr ? 'fr-FR' : 'en-US')} / ${resolvedTargetEquiv.toLocaleString(
                  isFr ? 'fr-FR' : 'en-US'
                )}`}
            {!isMaxTier && resolvedTier > 5 && (
              <span className="font-normal text-[#71717A] ml-1">
                {isFr ? '(Gardiens ÷100)' : '(Guardians ÷100)'}
              </span>
            )}
          </span>
          {bonusDef && (
            <span className="text-[#0E0E10] font-bold leading-snug">
              {isFr ? bonusDef.bonusLabelFr : bonusDef.bonusLabelEn}
            </span>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between w-full pt-1 gap-2 border-t border-[#0E0E10]/12">
          {claimableMissionTiers.length > 0 && onClaimMissionTiers ? (
            <button
              type="button"
              onClick={() => {
                gameAudio.playTierAdvance();
                onClaimMissionTiers(claimableMissionTiers);
              }}
              className="h-8 px-3 bg-[#FEF08A] hover:bg-[#FACC15] text-[#0E0E10] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] active:shadow-none font-mono text-[11px] font-black uppercase flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>{isFr ? 'Réclamer' : 'Claim'}</span>
              <span className="px-1.5 py-0.5 bg-[#0E0E10] text-[#FEF08A] font-black">
                +{claimableMissionTiers.length}
              </span>
            </button>
          ) : (
            <div className="text-[10px] font-mono font-semibold text-[#71717A]">
              {isFr ? 'Bonus permanents' : 'Permanent bonuses'}
            </div>
          )}

          {onOpenRoadmap && (
            <button
              type="button"
              onClick={() => {
                gameAudio.playUiSelect();
                onOpenRoadmap();
              }}
              className="h-8 px-3 bg-[#F5F5F3] hover:bg-[#18181B] hover:text-[#FFFFFF] text-[#0E0E10] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] active:shadow-none font-mono text-[10.5px] font-extrabold uppercase flex items-center gap-1.5 cursor-pointer transition-colors ml-auto shrink-0"
            >
              <span>{isFr ? 'Feuille de route (30 Paliers)' : 'View 30 Tiers'}</span>
              <span>→</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
