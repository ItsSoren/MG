import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

type Consumer = {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  animate: boolean;
  drawnStatic: boolean;
};

const OFFSCREEN_SIZE = 128;
const STATIC_TIME = 0.82;

type Vec3 = [number, number, number];
type TriFace = {
  pts: Array<[number, number]>;
  depth: number;
  fill: string;
};

interface MeshData {
  verts: Vec3[];
  faces: Array<[number, number, number]>;
  palette: (shade: number) => string;
}

// 1. Regular Tetrahedron (warm golden yellow)
const TETRA_DATA: MeshData = {
  verts: [
    [1, 1, 1],
    [-1, -1, 1],
    [-1, 1, -1],
    [1, -1, -1],
  ],
  faces: [
    [0, 2, 1],
    [0, 1, 3],
    [0, 3, 2],
    [1, 2, 3],
  ],
  palette: (s) => {
    const r = Math.round(188 + s * 67);
    const g = Math.round(118 + s * 124);
    const b = Math.round(12 + s * 116);
    return `rgb(${r},${g},${b})`;
  },
};

// 2. Crisp Cube (vibrant sky-cyan / slate-blue facets)
const CUBE_DATA: MeshData = {
  verts: [
    [-1, -1, -1],
    [1, -1, -1],
    [1, 1, -1],
    [-1, 1, -1],
    [-1, -1, 1],
    [1, -1, 1],
    [1, 1, 1],
    [-1, 1, 1],
  ],
  faces: [
    [4, 5, 6], [4, 6, 7], // front
    [1, 0, 3], [1, 3, 2], // back
    [3, 7, 6], [3, 6, 2], // top
    [0, 1, 5], [0, 5, 4], // bottom
    [5, 1, 2], [5, 2, 6], // right
    [0, 4, 7], [0, 7, 3], // left
  ],
  palette: (s) => {
    const r = Math.round(28 + s * 130);
    const g = Math.round(118 + s * 122);
    const b = Math.round(185 + s * 70);
    return `rgb(${r},${g},${b})`;
  },
};

// 3. Low-poly 3D Torus (warm amber-coral facets)
function buildTorusData(majorR = 0.92, minorR = 0.34, majSeg = 10, minSeg = 6): MeshData {
  const verts: Vec3[] = [];
  const faces: Array<[number, number, number]> = [];
  for (let i = 0; i < majSeg; i++) {
    const u = (i / majSeg) * Math.PI * 2;
    const cu = Math.cos(u);
    const su = Math.sin(u);
    for (let j = 0; j < minSeg; j++) {
      const v = (j / minSeg) * Math.PI * 2;
      const cv = Math.cos(v);
      const sv = Math.sin(v);
      const r = majorR + minorR * cv;
      verts.push([r * cu, r * su, minorR * sv]);
    }
  }
  for (let i = 0; i < majSeg; i++) {
    const ni = (i + 1) % majSeg;
    for (let j = 0; j < minSeg; j++) {
      const nj = (j + 1) % minSeg;
      const a = i * minSeg + j;
      const b = ni * minSeg + j;
      const c = ni * minSeg + nj;
      const d = i * minSeg + nj;
      faces.push([a, b, c]);
      faces.push([a, c, d]);
    }
  }
  return {
    verts,
    faces,
    palette: (s) => {
      const r = Math.round(190 + s * 65);
      const g = Math.round(62 + s * 128);
      const b = Math.round(32 + s * 112);
      return `rgb(${r},${g},${b})`;
    },
  };
}

const TORUS_DATA = buildTorusData(0.95, 0.34, 10, 6);

function appendTransformedFaces(
  out: TriFace[],
  data: MeshData,
  offset: Vec3,
  localScale: number,
  rotX: number,
  rotY: number,
  rotZ: number,
  halfW: number,
  halfH: number,
  projScale: number
) {
  const cx = Math.cos(rotX);
  const sx = Math.sin(rotX);
  const cy = Math.cos(rotY);
  const sy = Math.sin(rotY);
  const cz = Math.cos(rotZ);
  const sz = Math.sin(rotZ);

  const transformed: Vec3[] = new Array(data.verts.length);
  for (let i = 0; i < data.verts.length; i++) {
    const [vx, vy, vz] = data.verts[i];
    const x0 = vx * localScale;
    const y0 = vy * localScale;
    const z0 = vz * localScale;

    // Rotate Y -> X -> Z
    const x1 = x0 * cy + z0 * sy;
    const y1 = y0;
    const z1 = -x0 * sy + z0 * cy;

    const x2 = x1;
    const y2 = y1 * cx - z1 * sx;
    const z2 = y1 * sx + z1 * cx;

    const x3 = x2 * cz - y2 * sz;
    const y3 = x2 * sz + y2 * cz;
    const z3 = z2;

    transformed[i] = [x3 + offset[0], y3 + offset[1], z3 + offset[2]];
  }

  const camDist = 4.6;
  const lx = -0.45;
  const ly = 0.72;
  const lz = 0.53;

  for (let i = 0; i < data.faces.length; i++) {
    const [ia, ib, ic] = data.faces[i];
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

    if (nz <= 0) continue;

    const ndl = Math.max(0, nx * lx + ny * ly + nz * lz);
    const rim = Math.max(0, -nx * 0.5 + ny * 0.35 + nz * 0.4) * 0.24;
    const shade = Math.min(1, 0.34 + ndl * 0.72 + rim);

    const pA = camDist / (camDist - a[2]);
    const pB = camDist / (camDist - b[2]);
    const pC = camDist / (camDist - c[2]);

    out.push({
      pts: [
        [halfW + a[0] * projScale * pA, halfH - a[1] * projScale * pA],
        [halfW + b[0] * projScale * pB, halfH - b[1] * projScale * pB],
        [halfW + c[0] * projScale * pC, halfH - c[1] * projScale * pC],
      ],
      depth: (a[2] + b[2] + c[2]) / 3,
      fill: data.palette(shade),
    });
  }
}

function getTriadPositions(t: number): [Vec3, Vec3, Vec3] {
  const orbitR = 0.62;
  const speed = t * 1.15;
  const tilt = 0.46;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);

  const place = (phase: number, verticalWave: number): Vec3 => {
    const a = speed + phase;
    const ox = Math.cos(a) * orbitR;
    const oz = Math.sin(a) * orbitR;
    const oy = Math.sin(t * 1.6 + verticalWave) * 0.14;
    return [ox, oy * ct - oz * st, oy * st + oz * ct];
  };

  return [
    place(0, 0),
    place((Math.PI * 2) / 3, 2.1),
    place((Math.PI * 4) / 3, 4.2),
  ];
}

function drawFallbackTriad(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  ctx.clearRect(0, 0, w, h);
  const halfW = w * 0.5;
  const halfH = h * 0.5;
  const projScale = Math.min(w, h) * 0.34;
  const [pTetra, pCube, pTorus] = getTriadPositions(t);

  const faces: TriFace[] = [];

  appendTransformedFaces(
    faces,
    TETRA_DATA,
    pTetra,
    0.46,
    0.35 + t * 1.4,
    t * 1.9,
    t * 0.7,
    halfW,
    halfH,
    projScale
  );

  appendTransformedFaces(
    faces,
    CUBE_DATA,
    pCube,
    0.31,
    t * 1.25 + 0.5,
    -t * 1.55,
    0.3 + t * 0.6,
    halfW,
    halfH,
    projScale
  );

  appendTransformedFaces(
    faces,
    TORUS_DATA,
    pTorus,
    0.34,
    0.75 + t * 1.7,
    t * 1.15,
    -t * 1.35,
    halfW,
    halfH,
    projScale
  );

  faces.sort((u, v) => u.depth - v.depth);
  for (let i = 0; i < faces.length; i++) {
    const face = faces[i];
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
  private tetraMesh: THREE.Mesh | null = null;
  private cubeMesh: THREE.Mesh | null = null;
  private torusMesh: THREE.Mesh | null = null;
  private webglFailed = false;
  private contextLost = false;
  private consumers = new Set<Consumer>();
  private rafId: number | null = null;
  private startTime = 0;

  private ensureWebGL(): boolean {
    if (this.webglFailed || this.contextLost) return false;
    if (this.renderer && this.scene && this.camera && this.tetraMesh && this.cubeMesh && this.torusMesh) {
      return true;
    }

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
      renderer.toneMappingExposure = 1.1;

      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.contextLost = true;
      });
      canvas.addEventListener('webglcontextrestored', () => {
        this.contextLost = false;
      });

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 20);
      camera.position.set(0, 0.1, 3.65);
      camera.lookAt(0, 0, 0);

      // Three-point studio lighting so every facet reads as crisp 3D geometry
      const hemi = new THREE.HemisphereLight(0xfef9c3, 0x334155, 1.18);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.35);
      keyLight.position.set(-2.4, 3.2, 2.8);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.3);
      rimLight.position.set(2.8, -1.2, -2.0);
      scene.add(rimLight);

      // 1. Golden Tetrahedron
      const rawTetra = new THREE.TetrahedronGeometry(0.56, 0);
      const flatTetra = rawTetra.index ? rawTetra.toNonIndexed() : rawTetra;
      if (flatTetra !== rawTetra) rawTetra.dispose();
      flatTetra.computeVertexNormals();
      const tetraMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xca8a04,
        emissiveIntensity: 0.18,
        roughness: 0.28,
        metalness: 0.24,
        flatShading: true,
      });
      const tetraMesh = new THREE.Mesh(flatTetra, tetraMat);
      scene.add(tetraMesh);

      // 2. Cyan-Blue Cube
      const rawCube = new THREE.BoxGeometry(0.56, 0.56, 0.56);
      const flatCube = rawCube.index ? rawCube.toNonIndexed() : rawCube;
      if (flatCube !== rawCube) rawCube.dispose();
      flatCube.computeVertexNormals();
      const cubeMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.18,
        roughness: 0.26,
        metalness: 0.28,
        flatShading: true,
      });
      const cubeMesh = new THREE.Mesh(flatCube, cubeMat);
      scene.add(cubeMesh);

      // 3. Coral-Amber Torus
      const rawTorus = new THREE.TorusGeometry(0.32, 0.12, 8, 14);
      const flatTorus = rawTorus.index ? rawTorus.toNonIndexed() : rawTorus;
      if (flatTorus !== rawTorus) rawTorus.dispose();
      flatTorus.computeVertexNormals();
      const torusMat = new THREE.MeshStandardMaterial({
        color: 0xfb7185,
        emissive: 0xe11d48,
        emissiveIntensity: 0.18,
        roughness: 0.28,
        metalness: 0.25,
        flatShading: true,
      });
      const torusMesh = new THREE.Mesh(flatTorus, torusMat);
      scene.add(torusMesh);

      this.renderer = renderer;
      this.scene = scene;
      this.camera = camera;
      this.tetraMesh = tetraMesh;
      this.cubeMesh = cubeMesh;
      this.torusMesh = torusMesh;
      return true;
    } catch {
      this.webglFailed = true;
      return false;
    }
  }

  private renderAtTime(t: number): HTMLCanvasElement | null {
    if (
      !this.ensureWebGL() ||
      !this.renderer ||
      !this.scene ||
      !this.camera ||
      !this.tetraMesh ||
      !this.cubeMesh ||
      !this.torusMesh
    ) {
      return null;
    }
    const [pTetra, pCube, pTorus] = getTriadPositions(t);
    this.tetraMesh.position.set(pTetra[0] * 0.96, pTetra[1] * 0.96, pTetra[2] * 0.96);
    this.tetraMesh.rotation.set(0.35 + t * 1.4, t * 1.9, t * 0.7);

    this.cubeMesh.position.set(pCube[0] * 0.96, pCube[1] * 0.96, pCube[2] * 0.96);
    this.cubeMesh.rotation.set(t * 1.25 + 0.5, -t * 1.55, 0.3 + t * 0.6);

    this.torusMesh.position.set(pTorus[0] * 0.96, pTorus[1] * 0.96, pTorus[2] * 0.96);
    this.torusMesh.rotation.set(0.75 + t * 1.7, t * 1.15, -t * 1.35);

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
    const src = this.renderAtTime(STATIC_TIME);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (src) {
      ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
    } else {
      drawFallbackTriad(ctx, canvas.width, canvas.height, STATIC_TIME);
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

  private lastAnimDrawMs = 0;

  private tick = (now: number) => {
    this.rafId = null;
    if (!this.hasAnimatedConsumers()) return;

    if (now - this.lastAnimDrawMs >= 32) {
      this.lastAnimDrawMs = now;
      const t = (now - this.startTime) * 0.001 + STATIC_TIME;

      // Avoid synchronous WebGL->2D GPU readback stalls during active 3D gameplay
      for (const c of this.consumers) {
        if (!c.animate) continue;
        const { canvas, ctx } = c;
        if (canvas.width <= 0 || canvas.height <= 0) continue;
        drawFallbackTriad(ctx, canvas.width, canvas.height, t);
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
 * True 3D orbiting geometric resource triad (Tetrahedron + Cube + Torus).
 * All three spin on their own axes while smoothly orbiting one another.
 */
export const Polygon3DIcon: React.FC<{
  size?: number;
  animate?: boolean;
  className?: string;
}> = ({ size = 16, animate = true, className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const consumerRef = useRef<Consumer | null>(null);

  const displaySize = Math.max(15, Math.round(size * 1.28));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const px = Math.max(28, Math.ceil(displaySize * dpr));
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
