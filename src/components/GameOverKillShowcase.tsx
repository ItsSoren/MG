import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  KILL_PROGRESSION_TIERS,
  MAX_KILL_TIER,
  getKillTierForTotalKills,
  getKillTierProgress,
  type KillProgressionTierDef,
} from '../game/progression';
import type { EnemyKind } from '../game/types';
import { gameAudio } from '../game/sound';
import { PolygonBadge } from './PolygonUi';

export interface GameOverKillShowcaseProps {
  runKills: number;
  killsByKind?: Partial<Record<EnemyKind, number>>;
  totalCareerKills: number;
  previousCareerKills?: number;
  newlyReachedKillTiers?: number[];
  lang: 'fr' | 'en';
  onClaimKillTiers?: (tiers: number[]) => void;
  claimableKillTiers?: number[];
  onOpenRoadmap?: () => void;
}

type ShowcaseShapeKind = 'cube' | 'tetrahedron' | 'torus' | 'octahedron' | 'pylon' | 'hourglass' | 'boss';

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
  mesh: THREE.Mesh;
  trails: THREE.Mesh[];
  kind: ShowcaseShapeKind;
  startPos: THREE.Vector3;
  controlPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  delaySec: number;
  spawnDurationSec: number;
  idleDurationSec: number;
  flightDurationSec: number;
  rotSpeed: THREE.Vector3;
  phase: 'waiting' | 'spawning' | 'idling' | 'flying' | 'impacted';
  elapsedSec: number;
  baseScale: number;
  impacted: boolean;
}

// Reusable math scratchpads outside render loop for zero GC
const _tempPos = new THREE.Vector3();
const _tempPoint = new THREE.Vector3();

export const GameOverKillShowcase: React.FC<GameOverKillShowcaseProps> = ({
  runKills,
  killsByKind,
  totalCareerKills,
  previousCareerKills,
  newlyReachedKillTiers = [],
  lang,
  onClaimKillTiers,
  claimableKillTiers = [],
  onOpenRoadmap,
}) => {
  const isFr = lang === 'fr';
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);

  // Initial career kills before this run's bank
  const prevCareerKills = Math.max(0, previousCareerKills ?? Math.max(0, totalCareerKills - runKills));

  // Visual counter states
  const [displayedRunKills, setDisplayedRunKills] = useState<number>(0);
  const [displayedCareerKills, setDisplayedCareerKills] = useState<number>(prevCareerKills);
  const [activeTierBanner, setActiveTierBanner] = useState<KillProgressionTierDef | null>(null);
  const [impactFlash, setImpactFlash] = useState<boolean>(false);

  // Check prefers-reduced-motion
  const prefersReducedMotion = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  // Compute live tier progress for displayed career kills
  const currentTierProgress = useMemo(() => {
    return getKillTierProgress(displayedCareerKills);
  }, [displayedCareerKills]);

  // Audio trigger ref to avoid duplicate sound chimes
  const playedTierAudioRef = useRef<Set<number>>(new Set());

  // Setup Three.js scene & animation
  useEffect(() => {
    const container = containerRef.current;
    const mount = canvasMountRef.current;
    if (!container || !mount) return;

    if (prefersReducedMotion) {
      setDisplayedRunKills(runKills);
      setDisplayedCareerKills(totalCareerKills);
      if (newlyReachedKillTiers.length > 0) {
        const top = KILL_PROGRESSION_TIERS[newlyReachedKillTiers[newlyReachedKillTiers.length - 1] - 1];
        if (top) setActiveTierBanner(top);
      }
      return;
    }

    const width = container.clientWidth || 460;
    const height = 240;

    // Detect software WebGL
    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    // Scene & Renderer
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 100);
    camera.position.set(0, 0, 11);

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    mount.appendChild(renderer.domElement);

    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.4);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 2.2);
    dirLight.position.set(4, 8, 8);
    scene.add(dirLight);

    const counterGlowLight = new THREE.PointLight(0xf43f5e, 2.5, 12);
    counterGlowLight.position.set(0, 0.5, 2);
    scene.add(counterGlowLight);

    // Shared Geometries
    const geometries: Record<string, THREE.BufferGeometry> = {
      cube: new THREE.BoxGeometry(0.38, 0.38, 0.38),
      tetrahedron: new THREE.TetrahedronGeometry(0.32),
      torus: new THREE.TorusGeometry(0.24, 0.08, 8, 16),
      octahedron: new THREE.OctahedronGeometry(0.3),
      pylon: new THREE.CylinderGeometry(0.12, 0.22, 0.48, 6),
      hourglass: new THREE.OctahedronGeometry(0.34, 0),
      boss: new THREE.DodecahedronGeometry(0.48),
      trail: new THREE.SphereGeometry(0.08, 6, 6),
    };

    // Shared Materials
    const materials: Record<string, THREE.Material> = {
      cube: new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0x881337,
        emissiveIntensity: 0.6,
        roughness: 0.25,
        metalness: 0.3,
      }),
      tetrahedron: new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0x78350f,
        emissiveIntensity: 0.6,
        roughness: 0.25,
        metalness: 0.3,
      }),
      torus: new THREE.MeshStandardMaterial({
        color: 0xa855f7,
        emissive: 0x581c87,
        emissiveIntensity: 0.6,
        roughness: 0.25,
        metalness: 0.3,
      }),
      octahedron: new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x164e63,
        emissiveIntensity: 0.6,
        roughness: 0.25,
        metalness: 0.3,
      }),
      pylon: new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x064e3b,
        emissiveIntensity: 0.6,
        roughness: 0.25,
        metalness: 0.3,
      }),
      hourglass: new THREE.MeshStandardMaterial({
        color: 0xd4af37,
        emissive: 0x1e3a8a,
        emissiveIntensity: 0.7,
        roughness: 0.2,
        metalness: 0.75,
      }),
      boss: new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xb45309,
        emissiveIntensity: 0.8,
        roughness: 0.15,
        metalness: 0.8,
      }),
      trail: new THREE.MeshBasicMaterial({
        color: 0xfecdd3,
        transparent: true,
        opacity: 0.5,
      }),
    };

    // Determine enemy shape distribution from killsByKind
    const enemyDistribution: ShowcaseShapeKind[] = [];
    if (killsByKind && Object.keys(killsByKind).length > 0) {
      for (const [k, count] of Object.entries(killsByKind)) {
        if (count && count > 0) {
          const shape = getShowcaseShape(k);
          const weight = Math.max(1, Math.min(30, Math.round(count / 10)));
          for (let w = 0; w < weight; w++) {
            enemyDistribution.push(shape);
          }
        }
      }
    }
    if (enemyDistribution.length === 0) {
      enemyDistribution.push('cube');
    }

    // Number of particles: ~1 per 10 kills, clamped between 1 and 120 (or 0 if 0 kills)
    const particleCount =
      runKills === 0
        ? 0
        : Math.max(1, Math.min(isSoftwareGl ? 36 : 120, Math.round(runKills / 10)));

    const particles: ParticleTrack[] = [];
    const animationTotalSec = 2.4;

    for (let i = 0; i < particleCount; i++) {
      const kind = enemyDistribution[i % enemyDistribution.length] || 'cube';
      const geom = geometries[kind] || geometries.cube;
      const mat = materials[kind] || materials.cube;

      const mesh = new THREE.Mesh(geom, mat);
      mesh.scale.setScalar(0);
      scene.add(mesh);

      // Trailing sparkles
      const trails: THREE.Mesh[] = [];
      const trailCount = isSoftwareGl ? 1 : 3;
      for (let t = 0; t < trailCount; t++) {
        const trMesh = new THREE.Mesh(geometries.trail, materials.trail.clone());
        trMesh.scale.setScalar(0);
        scene.add(trMesh);
        trails.push(trMesh);
      }

      // Position around the central counter: y is approx +0.6 in Three.js space
      const angle = (i / Math.max(1, particleCount)) * Math.PI * 2 + (Math.random() - 0.5) * 0.6;
      const radius = 1.0 + Math.random() * 2.2;
      const startX = Math.cos(angle) * radius * 1.6;
      const startY = 0.5 + Math.sin(angle) * (radius * 0.85);
      const startZ = (Math.random() - 0.5) * 1.2;

      // Curved control point arching outwards
      const controlX = startX * 1.35 + (Math.random() - 0.5) * 1.8;
      const controlY = startY + 1.2 + Math.random() * 1.4;
      const controlZ = startZ + 1.2;

      // Target bar at the bottom: Y approx -2.9, spread along X
      const barX = -3.8 + ((i + 0.5) / Math.max(1, particleCount)) * 7.6;
      const barY = -2.85;
      const barZ = 0.1;

      // Timings staggered across the animation duration
      const delaySec = (i / Math.max(1, particleCount)) * 1.5 + Math.random() * 0.15;
      const spawnDurationSec = 0.18;
      const idleDurationSec = 0.22 + Math.random() * 0.28;
      const flightDurationSec = 0.55 + Math.random() * 0.2;

      particles.push({
        mesh,
        trails,
        kind,
        startPos: new THREE.Vector3(startX, startY, startZ),
        controlPos: new THREE.Vector3(controlX, controlY, controlZ),
        targetPos: new THREE.Vector3(barX, barY, barZ),
        delaySec,
        spawnDurationSec,
        idleDurationSec,
        flightDurationSec,
        rotSpeed: new THREE.Vector3(
          (Math.random() - 0.5) * 5.0,
          (Math.random() - 0.5) * 5.0,
          (Math.random() - 0.5) * 5.0
        ),
        phase: 'waiting',
        elapsedSec: 0,
        baseScale: kind === 'boss' ? 1.35 : 0.95 + (Math.random() - 0.5) * 0.2,
        impacted: false,
      });
    }

    // Animation Loop
    let animId = 0;
    let clock = new THREE.Clock();
    let totalElapsedSec = 0;
    let impactsCount = 0;

    const animate = () => {
      const dt = Math.min(clock.getDelta(), 0.1);
      totalElapsedSec += dt;

      // Interpolate run kills counter smoothly
      const counterProgress = Math.min(1, totalElapsedSec / animationTotalSec);
      // Smooth ease-out cubic
      const easedProgress = 1 - Math.pow(1 - counterProgress, 3);
      const currentRunKills = Math.round(runKills * easedProgress);
      setDisplayedRunKills(currentRunKills);

      // Interpolate career kills smoothly
      const currentCareerKills = Math.round(
        prevCareerKills + (totalCareerKills - prevCareerKills) * easedProgress
      );
      setDisplayedCareerKills(currentCareerKills);

      // Check newly reached kill tier banners
      const reachedTier = getKillTierForTotalKills(currentCareerKills);
      if (newlyReachedKillTiers.includes(reachedTier) && !playedTierAudioRef.current.has(reachedTier)) {
        playedTierAudioRef.current.add(reachedTier);
        const def = KILL_PROGRESSION_TIERS[reachedTier - 1];
        if (def) {
          setActiveTierBanner(def);
          gameAudio.playLevelUp();
        }
      }

      // Update particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.elapsedSec += dt;

        if (p.elapsedSec < p.delaySec) {
          p.phase = 'waiting';
          p.mesh.scale.setScalar(0);
          continue;
        }

        const localTime = p.elapsedSec - p.delaySec;

        // Phase 1: Spawn
        if (localTime < p.spawnDurationSec) {
          p.phase = 'spawning';
          const t = localTime / p.spawnDurationSec;
          // Pop with overshoot
          const scale = Math.sin(t * Math.PI * 0.5) * (1.15 * p.baseScale);
          p.mesh.scale.setScalar(scale);
          p.mesh.position.copy(p.startPos);
          p.mesh.rotation.x += p.rotSpeed.x * dt;
          p.mesh.rotation.y += p.rotSpeed.y * dt;
          continue;
        }

        // Phase 2: Idle float
        const idleTime = localTime - p.spawnDurationSec;
        if (idleTime < p.idleDurationSec) {
          p.phase = 'idling';
          const idleRatio = idleTime / p.idleDurationSec;
          p.mesh.scale.setScalar(p.baseScale * (1 + 0.08 * Math.sin(idleRatio * Math.PI * 2)));
          p.mesh.position.copy(p.startPos);
          p.mesh.position.y += Math.sin(idleRatio * Math.PI * 4) * 0.12;
          p.mesh.rotation.x += p.rotSpeed.x * dt;
          p.mesh.rotation.y += p.rotSpeed.y * dt;
          continue;
        }

        // Phase 3: Flight along quadratic Bezier curve
        const flightTime = idleTime - p.idleDurationSec;
        if (flightTime < p.flightDurationSec) {
          p.phase = 'flying';
          const t = flightTime / p.flightDurationSec;
          // Smooth ease-in quadratic for acceleration towards bar
          const tEased = t * t;

          // Quadratic Bezier formula: (1-t)^2 * P0 + 2(1-t)t * P1 + t^2 * P2
          const invT = 1 - tEased;
          const w0 = invT * invT;
          const w1 = 2 * invT * tEased;
          const w2 = tEased * tEased;

          _tempPos.x = w0 * p.startPos.x + w1 * p.controlPos.x + w2 * p.targetPos.x;
          _tempPos.y = w0 * p.startPos.y + w1 * p.controlPos.y + w2 * p.targetPos.y;
          _tempPos.z = w0 * p.startPos.z + w1 * p.controlPos.z + w2 * p.targetPos.z;

          p.mesh.position.copy(_tempPos);
          p.mesh.scale.setScalar(p.baseScale * (1 - t * 0.2));
          p.mesh.rotation.x += p.rotSpeed.x * dt * 2;
          p.mesh.rotation.y += p.rotSpeed.y * dt * 2;

          // Update trailing sparkles
          for (let trIdx = 0; trIdx < p.trails.length; trIdx++) {
            const tr = p.trails[trIdx];
            const lag = (trIdx + 1) * 0.06;
            const tLag = Math.max(0, t - lag);
            const tLagEased = tLag * tLag;
            const invTLag = 1 - tLagEased;

            _tempPoint.x =
              invTLag * invTLag * p.startPos.x +
              2 * invTLag * tLagEased * p.controlPos.x +
              tLagEased * tLagEased * p.targetPos.x;
            _tempPoint.y =
              invTLag * invTLag * p.startPos.y +
              2 * invTLag * tLagEased * p.controlPos.y +
              tLagEased * tLagEased * p.targetPos.y;
            _tempPoint.z =
              invTLag * invTLag * p.startPos.z +
              2 * invTLag * tLagEased * p.controlPos.z +
              tLagEased * tLagEased * p.targetPos.z;

            tr.position.copy(_tempPoint);
            const trScale = p.baseScale * 0.35 * (1 - trIdx * 0.25) * (1 - tLag);
            tr.scale.setScalar(Math.max(0, trScale));
            const trMat = tr.material as THREE.MeshBasicMaterial;
            if (trMat) trMat.opacity = Math.max(0, 0.6 * (1 - tLag));
          }
          continue;
        }

        // Phase 4: Impacted
        if (!p.impacted) {
          p.impacted = true;
          p.phase = 'impacted';
          p.mesh.scale.setScalar(0);
          for (const tr of p.trails) {
            tr.scale.setScalar(0);
          }
          impactsCount++;
          // Trigger visual impact flash on bar
          setImpactFlash(true);
          setTimeout(() => setImpactFlash(false), 80);

          // Subtle audio cue every few impacts
          if (impactsCount % 8 === 1) {
            gameAudio.playPickup(Math.min(5, Math.floor(impactsCount / 8)));
          }
        }
      }

      renderer.render(scene, camera);

      if (totalElapsedSec < animationTotalSec + 1.2) {
        animId = requestAnimationFrame(animate);
      } else {
        // Animation finished: ensure final target values
        setDisplayedRunKills(runKills);
        setDisplayedCareerKills(totalCareerKills);
      }
    };

    animId = requestAnimationFrame(animate);

    // Resize handling
    const handleResize = () => {
      if (!container || !renderer) return;
      const w = container.clientWidth || 460;
      camera.aspect = w / height;
      camera.updateProjectionMatrix();
      renderer.setSize(w, height);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);

      // Clean disposal
      for (const p of particles) {
        scene.remove(p.mesh);
        for (const tr of p.trails) {
          scene.remove(tr);
          tr.geometry.dispose();
          if (Array.isArray(tr.material)) {
            tr.material.forEach((m) => m.dispose());
          } else {
            tr.material.dispose();
          }
        }
      }
      for (const geom of Object.values(geometries)) {
        geom.dispose();
      }
      for (const mat of Object.values(materials)) {
        mat.dispose();
      }
      renderer.dispose();
      if (mount.contains(renderer.domElement)) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [
    runKills,
    killsByKind,
    totalCareerKills,
    prevCareerKills,
    newlyReachedKillTiers,
    prefersReducedMotion,
  ]);

  const {
    currentTier,
    nextTier,
    killsInSegment: killsInTier,
    killsNeededForSegment: killsNeededInTier,
    pct: progressPct,
  } = currentTierProgress;

  const currentTierDef = currentTier > 0 ? KILL_PROGRESSION_TIERS[currentTier - 1] : undefined;
  const nextTierDef = nextTier ? KILL_PROGRESSION_TIERS[nextTier - 1] : undefined;
  const isMaxTier = currentTier >= MAX_KILL_TIER;

  return (
    <div
      ref={containerRef}
      className="relative w-full rounded-none bg-[#090A0F] border-[2.5px] border-[#0E0E10] shadow-[0_4px_0_#0E0E10] text-[#FFFFFF] overflow-hidden select-none"
    >
      {/* 3D Canvas Mount (Pointer events disabled so UI underneath is clickable) */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 z-0 pointer-events-none overflow-hidden"
        aria-hidden="true"
      />

      {/* Decorative ambient top glow */}
      <div
        className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-[#BE123C] via-[#F43F5E] to-[#FB7185] pointer-events-none"
        aria-hidden="true"
      />

      {/* Content Layer */}
      <div className="relative z-10 p-4 sm:p-5 flex flex-col items-center justify-between min-h-[240px] space-y-3">
        {/* Top Header: Counter & Run Statistics */}
        <div className="flex flex-col items-center text-center space-y-1">
          <div className="text-[10px] sm:text-[11px] font-mono font-extrabold uppercase tracking-[0.16em] text-[#FDA4AF] flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F43F5E]" />
            <span>{isFr ? 'Éliminations de la partie' : 'Run Enemies Slain'}</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#F43F5E]" />
          </div>

          {/* Hero Counter */}
          <div className="font-mono text-4xl sm:text-5xl font-black tabular-nums tracking-tight text-[#FFFFFF] drop-shadow-[0_0_12px_rgba(244,63,94,0.45)]">
            {displayedRunKills.toLocaleString(isFr ? 'fr-FR' : 'en-US')}
          </div>

          <div className="text-[11px] font-mono text-[#94A3B8] tabular-nums">
            {isFr ? 'Carrière (toutes cités + Boss) :' : 'Career (all realms + Bosses):'}{' '}
            <span className="text-[#F1F5F9] font-bold">
              {displayedCareerKills.toLocaleString(isFr ? 'fr-FR' : 'en-US')}
            </span>{' '}
            / 1 000 000
          </div>
        </div>

        {/* Celebratory Tier-Up Banner */}
        {activeTierBanner && (
          <div className="w-full max-w-md px-3 py-1.5 bg-[#BE123C]/90 border border-[#F43F5E] shadow-[0_2px_8px_rgba(244,63,94,0.35)] flex items-center justify-between gap-2 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-base">★</span>
              <div className="min-w-0">
                <div className="text-[9.5px] font-mono font-black uppercase tracking-wider text-[#FFE4E6]">
                  {isFr ? 'NOUVEAU PALIER ATTEINT !' : 'NEW KILL TIER REACHED!'}
                </div>
                <div className="text-xs font-black text-[#FFFFFF] truncate">
                  {isFr ? `Palier ${activeTierBanner.tier} : ${activeTierBanner.titleFr}` : `Tier ${activeTierBanner.tier}: ${activeTierBanner.titleEn}`}
                </div>
              </div>
            </div>
            <PolygonBadge
              amount={activeTierBanner.polygonReward}
              variant="reward"
              size="xs"
              lang={lang}
              className="shrink-0"
            />
          </div>
        )}

        {/* 30-Tier Kill Progression Bar */}
        <div className="w-full max-w-md space-y-1.5 bg-[#0F172A]/75 backdrop-blur-sm border border-[#334155] p-2.5">
          <div className="flex items-center justify-between text-xs font-mono font-bold tabular-nums">
            <span className="text-[#E2E8F0] flex items-center gap-1.5 min-w-0 flex-wrap">
              <span className="px-1.5 py-0.5 bg-[#BE123C] text-[#FFFFFF] font-black text-[10px] shrink-0">
                {isFr
                  ? `RANG CARRIÈRE · ${currentTier}/${MAX_KILL_TIER}`
                  : `CAREER RANK · ${currentTier}/${MAX_KILL_TIER}`}
              </span>
              <span className="text-[11px] text-[#CBD5E1] leading-tight">
                {currentTierDef ? (isFr ? currentTierDef.titleFr : currentTierDef.titleEn) : isFr ? 'Initié' : 'Initiate'}
              </span>
            </span>
            <span className="text-[#94A3B8] text-[10.5px] shrink-0 font-extrabold">
              {isMaxTier
                ? isFr
                  ? 'RANG MAX (100%)'
                  : 'MAX RANK (100%)'
                : `${Number(progressPct).toFixed(1)}%`}
            </span>
          </div>

          {/* Progress bar container */}
          <div
            className={`w-full h-3 bg-[#1E293B] border border-[#475569] overflow-hidden transition-all duration-100 ${
              impactFlash ? 'border-[#F43F5E] shadow-[0_0_8px_#F43F5E]' : ''
            }`}
          >
            <div
              className={`h-full transition-all duration-200 ${
                impactFlash
                  ? 'bg-gradient-to-r from-[#F43F5E] to-[#FDE047]'
                  : 'bg-gradient-to-r from-[#BE123C] via-[#E11D48] to-[#FB7185]'
              }`}
              style={{ width: `${Math.max(0, Math.min(100, Number(progressPct) || 0)).toFixed(1)}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10px] font-mono text-[#94A3B8] tabular-nums">
            <span>
              {isMaxTier
                ? isFr
                  ? '1 000 000 kills atteints'
                  : '1,000,000 kills completed'
                : `${killsInTier.toLocaleString(isFr ? 'fr-FR' : 'en-US')} / ${killsNeededInTier.toLocaleString(
                    isFr ? 'fr-FR' : 'en-US'
                  )} kills`}
            </span>
            {nextTierDef && (
              <span className="text-[#CBD5E1] leading-snug">
                {isFr ? `Suivant : ${nextTierDef.bonusLabelFr}` : `Next: ${nextTierDef.bonusLabelEn}`}
              </span>
            )}
          </div>
        </div>

        {/* Footer Actions (Claim & Roadmap) */}
        <div className="flex items-center justify-between w-full max-w-md pt-0.5 gap-2">
          {claimableKillTiers.length > 0 && onClaimKillTiers ? (
            <button
              type="button"
              onClick={() => {
                gameAudio.playForge();
                onClaimKillTiers(claimableKillTiers);
              }}
              className="h-8 px-3 bg-[#FEF08A] hover:bg-[#FACC15] text-[#0E0E10] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] font-mono text-[11px] font-black uppercase flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>{isFr ? 'Réclamer Paliers Kills' : 'Claim Kill Tiers'}</span>
              <span className="px-1.5 py-0.2 bg-[#0E0E10] text-[#FEF08A] rounded-xs font-black">
                +{claimableKillTiers.length}
              </span>
            </button>
          ) : (
            <div className="text-[10px] font-mono text-[#64748B]">
              {isFr ? 'Progression permanente active' : 'Permanent bonuses active'}
            </div>
          )}

          {onOpenRoadmap && (
            <button
              type="button"
              onClick={() => {
                gameAudio.playUiSelect();
                onOpenRoadmap();
              }}
              className="h-8 px-2.5 bg-[#1E293B] hover:bg-[#334155] text-[#F8FAFC] border border-[#475569] font-mono text-[10.5px] font-bold flex items-center gap-1 cursor-pointer transition-colors ml-auto"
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
