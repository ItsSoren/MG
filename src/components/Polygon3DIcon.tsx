import React, { useEffect, useRef } from 'react';

type Consumer = {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  animate: boolean;
  drawnStatic: boolean;
};

const STATIC_TIME = 0.45;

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

// Regular 3D Tetrahedron (gilded resource gold-amber facets)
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
    const r = Math.round(182 + s * 73);
    const g = Math.round(110 + s * 134);
    const b = Math.round(10 + s * 110);
    return `rgb(${r},${g},${b})`;
  },
};

function appendTransformedFaces(
  out: TriFace[],
  data: MeshData,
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

    transformed[i] = [x3, y3, z3];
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
    const rim = Math.max(0, -nx * 0.5 + ny * 0.35 + nz * 0.4) * 0.22;
    const shade = Math.min(1, 0.28 + ndl * 0.74 + rim);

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

function drawTetrahedron3D(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  ctx.clearRect(0, 0, w, h);
  const halfW = w * 0.5;
  const halfH = h * 0.5;
  const projScale = Math.min(w, h) * 0.31;

  const faces: TriFace[] = [];
  appendTransformedFaces(
    faces,
    TETRA_DATA,
    0.76,
    0.38 + Math.sin(t * 0.9) * 0.18,
    0.55 + t * 1.45,
    0.18 + Math.cos(t * 0.7) * 0.12,
    halfW,
    halfH,
    projScale
  );

  faces.sort((u, v) => u.depth - v.depth);
  const strokeW = Math.max(1, Math.min(w, h) * 0.048);
  ctx.strokeStyle = 'rgba(14, 14, 16, 0.82)';
  ctx.lineWidth = strokeW;
  ctx.lineJoin = 'round';

  for (let i = 0; i < faces.length; i++) {
    const face = faces[i];
    ctx.beginPath();
    ctx.moveTo(face.pts[0][0], face.pts[0][1]);
    ctx.lineTo(face.pts[1][0], face.pts[1][1]);
    ctx.lineTo(face.pts[2][0], face.pts[2][1]);
    ctx.closePath();
    ctx.fillStyle = face.fill;
    ctx.fill();
    ctx.stroke();
  }
}

class SharedPolygon3DEngine {
  private consumers = new Set<Consumer>();
  private rafId: number | null = null;
  private startTime = 0;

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
    drawTetrahedron3D(ctx, canvas.width, canvas.height, STATIC_TIME);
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

      for (const c of this.consumers) {
        if (!c.animate) continue;
        const { canvas, ctx } = c;
        if (canvas.width <= 0 || canvas.height <= 0) continue;
        drawTetrahedron3D(ctx, canvas.width, canvas.height, t);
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
 * True 3D spinning Tetrahedron resource icon.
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
