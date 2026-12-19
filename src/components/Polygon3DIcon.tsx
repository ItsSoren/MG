import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

type Consumer = {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  animate: boolean;
  drawnStatic: boolean;
};

const OFFSCREEN_SIZE = 128;
const STATIC_ROT_X = 0.42;
const STATIC_ROT_Y = 0.62;
const STATIC_ROT_Z = 0.14;

// True 3D mathematical fallback (exact regular tetrahedron vertices & faces)
// used only if WebGL is unavailable or context is lost.
const FALLBACK_VERTS: ReadonlyArray<readonly [number, number, number]> = [
  [1, 1, 1],
  [-1, -1, 1],
  [-1, 1, -1],
  [1, -1, -1],
];
const FALLBACK_FACES: ReadonlyArray<readonly [number, number, number]> = [
  [0, 2, 1],
  [0, 1, 3],
  [0, 3, 2],
  [1, 2, 3],
];

function drawFallbackTetrahedron(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  rotX: number,
  rotY: number,
  rotZ: number
) {
  ctx.clearRect(0, 0, w, h);
  const cx = Math.cos(rotX);
  const sx = Math.sin(rotX);
  const cy = Math.cos(rotY);
  const sy = Math.sin(rotY);
  const cz = Math.cos(rotZ);
  const sz = Math.sin(rotZ);

  const transformed: Array<[number, number, number]> = FALLBACK_VERTS.map(([vx, vy, vz]) => {
    // Rotate Y -> X -> Z
    const x1 = vx * cy + vz * sy;
    const y1 = vy;
    const z1 = -vx * sy + vz * cy;

    const x2 = x1;
    const y2 = y1 * cx - z1 * sx;
    const z2 = y1 * sx + z1 * cx;

    const x3 = x2 * cz - y2 * sz;
    const y3 = x2 * sz + y2 * cz;
    const z3 = z2;
    return [x3, y3, z3];
  });

  const camDist = 4.2;
  const scale = Math.min(w, h) * 0.42;
  const halfW = w * 0.5;
  const halfH = h * 0.5;

  // Light direction (normalized key light top-left-front)
  const lx = -0.45;
  const ly = 0.72;
  const lz = 0.53;

  const drawable: Array<{
    pts: Array<[number, number]>;
    depth: number;
    fill: string;
  }> = [];

  for (let i = 0; i < FALLBACK_FACES.length; i++) {
    const [ia, ib, ic] = FALLBACK_FACES[i];
    const a = transformed[ia];
    const b = transformed[ib];
    const c = transformed[ic];

    const abx = b[0] - a[0];
    const aby = b[1] - a[1];
    const abz = b[2] - a[2];
    const acx = c[0] - a[0];
    const acy = c[1] - a[1];
    const acz = c[2] - a[2];

    let nx = aby * acz - abz * acy;
    let ny = abz * acx - abx * acz;
    let nz = abx * acy - aby * acx;
    const nLen = Math.hypot(nx, ny, nz) || 1;
    nx /= nLen;
    ny /= nLen;
    nz /= nLen;

    // Back-face culling (camera sits at +Z looking toward origin)
    if (nz <= 0) continue;

    const ndl = Math.max(0, nx * lx + ny * ly + nz * lz);
    const rim = Math.max(0, -nx * 0.5 + ny * 0.35 + nz * 0.4) * 0.25;
    const shade = Math.min(1, 0.36 + ndl * 0.72 + rim);

    // Rich golden yellow enemy palette (#B45309 -> #FACC15 -> #FEF08A)
    const r = Math.round(188 + shade * 67);
    const g = Math.round(112 + shade * 128);
    const bCol = Math.round(12 + shade * 114);

    const project = (p: [number, number, number]): [number, number] => {
      const f = camDist / (camDist - p[2]);
      return [halfW + p[0] * scale * f * 0.62, halfH - p[1] * scale * f * 0.62];
    };

    drawable.push({
      pts: [project(a), project(b), project(c)],
      depth: (a[2] + b[2] + c[2]) / 3,
      fill: `rgb(${r},${g},${bCol})`,
    });
  }

  drawable.sort((u, v) => u.depth - v.depth);
  for (const face of drawable) {
    ctx.beginPath();
    ctx.moveTo(face.pts[0][0], face.pts[0][1]);
    ctx.lineTo(face.pts[1][0], face.pts[1][1]);
    ctx.lineTo(face.pts[2][0], face.pts[2][1]);
    ctx.closePath();
    ctx.fillStyle = face.fill;
    ctx.fill();
  }
}

class SharedPolygon3DEngine {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private mesh: THREE.Mesh | null = null;
  private webglFailed = false;
  private contextLost = false;
  private consumers = new Set<Consumer>();
  private rafId: number | null = null;
  private startTime = 0;

  private ensureWebGL(): boolean {
    if (this.webglFailed || this.contextLost) return false;
    if (this.renderer && this.scene && this.camera && this.mesh) return true;

    try {
      const canvas = document.createElement('canvas');
      canvas.width = OFFSCREEN_SIZE;
      canvas.height = OFFSCREEN_SIZE;

      const renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'low-power',
        preserveDrawingBuffer: false,
      });
      renderer.setPixelRatio(1);
      renderer.setSize(OFFSCREEN_SIZE, OFFSCREEN_SIZE, false);
      renderer.setClearColor(0x000000, 0);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;

      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.contextLost = true;
      });
      canvas.addEventListener('webglcontextrestored', () => {
        this.contextLost = false;
      });

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 20);
      camera.position.set(0, 0.12, 3.05);
      camera.lookAt(0, 0, 0);

      // Three-point studio lighting so every facet reads as crisp 3D golden crystal
      const hemi = new THREE.HemisphereLight(0xfef9c3, 0x78350f, 1.15);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.35);
      keyLight.position.set(-2.2, 3.2, 2.8);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0xfde047, 1.35);
      rimLight.position.set(2.8, -1.2, -2.0);
      scene.add(rimLight);

      // Real 3D flat-shaded TetrahedronGeometry (same geometry family as yellow enemies, zero border)
      const rawGeo = new THREE.TetrahedronGeometry(0.95, 0);
      const flatGeo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo;
      if (flatGeo !== rawGeo) rawGeo.dispose();
      flatGeo.computeVertexNormals();

      const mat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xca8a04,
        emissiveIntensity: 0.16,
        roughness: 0.3,
        metalness: 0.24,
        flatShading: true,
      });

      const mesh = new THREE.Mesh(flatGeo, mat);
      scene.add(mesh);

      this.renderer = renderer;
      this.scene = scene;
      this.camera = camera;
      this.mesh = mesh;
      return true;
    } catch {
      this.webglFailed = true;
      return false;
    }
  }

  private renderAtPose(rotX: number, rotY: number, rotZ: number): HTMLCanvasElement | null {
    if (!this.ensureWebGL() || !this.renderer || !this.scene || !this.camera || !this.mesh) {
      return null;
    }
    this.mesh.rotation.set(rotX, rotY, rotZ);
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement;
  }

  public addConsumer(consumer: Consumer) {
    this.consumers.add(consumer);
    this.renderSingleStaticIfNeeded(consumer);
    this.syncLoop();
  }

  public removeConsumer(consumer: Consumer) {
    this.consumers.delete(consumer);
    this.syncLoop();
  }

  public updateConsumer(consumer: Consumer) {
    if (!consumer.animate) {
      consumer.drawnStatic = false;
      this.renderSingleStaticIfNeeded(consumer);
    }
    this.syncLoop();
  }

  private renderSingleStaticIfNeeded(consumer: Consumer) {
    if (consumer.animate || consumer.drawnStatic) return;
    const { canvas, ctx } = consumer;
    if (canvas.width <= 0 || canvas.height <= 0) return;
    const src = this.renderAtPose(STATIC_ROT_X, STATIC_ROT_Y, STATIC_ROT_Z);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (src) {
      ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
    } else {
      drawFallbackTetrahedron(
        ctx,
        canvas.width,
        canvas.height,
        STATIC_ROT_X,
        STATIC_ROT_Y,
        STATIC_ROT_Z
      );
    }
    consumer.drawnStatic = true;
  }

  private hasAnimatedConsumers(): boolean {
    for (const c of this.consumers) {
      if (c.animate) return true;
    }
    return false;
  }

  private syncLoop() {
    if (this.hasAnimatedConsumers()) {
      if (this.rafId === null) {
        this.startTime = performance.now();
        this.rafId = requestAnimationFrame(this.tick);
      }
    } else if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private tick = (now: number) => {
    this.rafId = null;
    if (!this.hasAnimatedConsumers()) return;

    const t = (now - this.startTime) * 0.001;
    const rotY = t * 1.45;
    const rotX = 0.36 + Math.sin(t * 0.95) * 0.24;
    const rotZ = Math.cos(t * 0.65) * 0.16;

    const src = this.renderAtPose(rotX, rotY, rotZ);

    for (const c of this.consumers) {
      if (!c.animate) continue;
      const { canvas, ctx } = c;
      if (canvas.width <= 0 || canvas.height <= 0) continue;
      if (src) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
      } else {
        drawFallbackTetrahedron(ctx, canvas.width, canvas.height, rotX, rotY, rotZ);
      }
    }

    this.rafId = requestAnimationFrame(this.tick);
  };
}

let sharedEngine: SharedPolygon3DEngine | null = null;
function getSharedEngine(): SharedPolygon3DEngine {
  if (!sharedEngine) {
    sharedEngine = new SharedPolygon3DEngine();
  }
  return sharedEngine;
}

/**
 * True 3D rotating borderless yellow Tetrahedron currency model (Polygons).
 * Uses a single shared offscreen Three.js WebGLRenderer blitted to lightweight
 * canvas instances so dozens of icons can animate at 60fps with 1 WebGL context.
 */
export const Polygon3DIcon: React.FC<{
  size?: number;
  animate?: boolean;
  className?: string;
}> = ({ size = 16, animate = true, className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const consumerRef = useRef<Consumer | null>(null);

  const displaySize = Math.max(11, Math.round(size * 1.15));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const px = Math.max(24, Math.ceil(displaySize * dpr));
    if (canvas.width !== px || canvas.height !== px) {
      canvas.width = px;
      canvas.height = px;
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const shouldAnimate = animate && !reducedMotion;

    const engine = getSharedEngine();
    if (!consumerRef.current) {
      consumerRef.current = {
        canvas,
        ctx,
        animate: shouldAnimate,
        drawnStatic: false,
      };
      engine.addConsumer(consumerRef.current);
    } else {
      consumerRef.current.animate = shouldAnimate;
      consumerRef.current.drawnStatic = false;
      engine.updateConsumer(consumerRef.current);
    }
  }, [displaySize, animate]);

  useEffect(() => {
    return () => {
      if (consumerRef.current) {
        getSharedEngine().removeConsumer(consumerRef.current);
        consumerRef.current = null;
      }
    };
  }, []);

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 align-middle ${className}`}
      style={{ width: displaySize, height: displaySize }}
      aria-hidden="true"
    >
      <canvas
        ref={canvasRef}
        className="block w-full h-full pointer-events-none"
        style={{ width: displaySize, height: displaySize }}
      />
    </span>
  );
};
