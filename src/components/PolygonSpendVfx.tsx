import { useEffect, useRef, useState } from 'react';
import {
  subscribePolygonSpendVfx,
  type PolygonSpendVfxEvent,
} from '../game/polygonSpendVfx';

interface FlyingTetra {
  id: number;
  x0: number;
  y0: number;
  cx: number;
  cy: number;
  x1: number;
  y1: number;
  delayMs: number;
  durationMs: number;
  startTimeMs: number;
  size: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  rgb: [number, number, number];
  trailHex: string;
  trail: Array<{ x: number; y: number }>;
  peakPop: number;
}

interface ImpactBurst {
  key: string;
  x: number;
  y: number;
  cost: number;
  polygonCount: number;
  color: string;
}

const MAX_RENDERED_POLYGONS = 120;
const MAX_ACTIVE_PARTICLES = 1200;
const MAX_ACTIVE_BURSTS = 24;

// Regular tetrahedron centered at origin (unit circumradius)
const S = 1 / Math.sqrt(3);
const TETRA_VERTS: ReadonlyArray<[number, number, number]> = [
  [S, S, S],
  [S, -S, -S],
  [-S, S, -S],
  [-S, -S, S],
];

// Outward-wound triangle face indices (verified: dot(normal, centroid) = +0.7698 > 0 for all 4 faces)
const TETRA_FACES: ReadonlyArray<[number, number, number]> = [
  [0, 1, 2],
  [0, 3, 1],
  [0, 2, 3],
  [1, 3, 2],
];

// Normalized directional key light matching top-left studio lighting
const LIGHT_X = -0.42;
const LIGHT_Y = -0.64;
const LIGHT_Z = 0.64;

function parseHexToRgb(hex: string): [number, number, number] {
  const clean = hex.trim().replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return [isNaN(r) ? 56 : r, isNaN(g) ? 189 : g, isNaN(b) ? 248 : b];
  }
  const num = parseInt(clean.slice(0, 6), 16);
  if (isNaN(num)) return [56, 189, 248];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function shadeRgb(rgb: [number, number, number], lum: number): string {
  // Cel-shaded tone curve: crisp dark shadow, vibrant midtone, subtle bright specular facet
  let r: number;
  let g: number;
  let b: number;
  if (lum >= 0.72) {
    const k = Math.min(1, (lum - 0.72) / 0.28) * 0.48;
    r = Math.round(rgb[0] + (255 - rgb[0]) * k);
    g = Math.round(rgb[1] + (255 - rgb[1]) * k);
    b = Math.round(rgb[2] + (255 - rgb[2]) * k);
  } else {
    const k = 0.46 + (lum / 0.72) * 0.54;
    r = Math.round(rgb[0] * k + 11 * (1 - k));
    g = Math.round(rgb[1] * k + 13 * (1 - k));
    b = Math.round(rgb[2] * k + 20 * (1 - k));
  }
  return `rgb(${r},${g},${b})`;
}

// Smooth launch-to-impact curve: brisk pop out, fluid arc, magnetic pull in
function easeDynamicArc(u: number): number {
  if (u < 0.35) {
    const t = u / 0.35;
    return 0.24 * (1 - Math.pow(1 - t, 2.4));
  }
  const t = (u - 0.35) / 0.65;
  return 0.24 + 0.76 * (t * t * (2.2 - 1.2 * t));
}

function evalQuadBezier(
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  t: number
): [number, number] {
  const mt = 1 - t;
  return [
    mt * mt * x0 + 2 * mt * t * cx + t * t * x1,
    mt * mt * y0 + 2 * mt * t * cy + t * t * y1,
  ];
}

function drawTetra3D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rx: number,
  ry: number,
  rz: number,
  rgb: [number, number, number],
  alpha: number
): void {
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);

  // Transform 4 vertices in 3D space (Rx -> Ry -> Rz)
  const vx = [0, 0, 0, 0];
  const vy = [0, 0, 0, 0];
  const vz = [0, 0, 0, 0];
  const px = [0, 0, 0, 0];
  const py = [0, 0, 0, 0];
  const fov = 3.6;

  for (let i = 0; i < 4; i++) {
    const [ox, oy, oz] = TETRA_VERTS[i];
    // Rotate X
    const y1 = oy * cx - oz * sx;
    const z1 = oy * sx + oz * cx;
    // Rotate Y
    const x2 = ox * cy + z1 * sy;
    const z2 = -ox * sy + z1 * cy;
    // Rotate Z
    const x3 = x2 * cz - y1 * sz;
    const y3 = x2 * sz + y1 * cz;

    vx[i] = x3;
    vy[i] = y3;
    vz[i] = z2;

    const persp = fov / (fov - z2 * 0.72);
    px[i] = x + x3 * radius * persp;
    py[i] = y + y3 * radius * persp;
  }

  // Compute visible faces (painter's sort back-to-front)
  const visible: Array<{ face: [number, number, number]; depth: number; lum: number }> = [];
  for (let f = 0; f < 4; f++) {
    const face = TETRA_FACES[f];
    const [a, b, c] = face;
    const e1x = vx[b] - vx[a];
    const e1y = vy[b] - vy[a];
    const e1z = vz[b] - vz[a];
    const e2x = vx[c] - vx[a];
    const e2y = vy[c] - vy[a];
    const e2z = vz[c] - vz[a];

    // Outward normal
    let nx = e1y * e2z - e1z * e2y;
    let ny = e1z * e2x - e1x * e2z;
    let nz = e1x * e2y - e1y * e2x;

    // Back-face cull in screen space (+Z faces camera)
    if (nz <= 0.01) continue;

    const nLen = Math.hypot(nx, ny, nz) || 1;
    nx /= nLen;
    ny /= nLen;
    nz /= nLen;

    const ndotl = Math.max(0, nx * LIGHT_X + ny * LIGHT_Y + nz * LIGHT_Z);
    const depth = (vz[a] + vz[b] + vz[c]) / 3;
    visible.push({ face, depth, lum: Math.min(1, 0.22 + ndotl * 0.88) });
  }

  visible.sort((u, v) => u.depth - v.depth);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1.25, radius * 0.17);
  ctx.strokeStyle = '#0E0E10';

  for (let i = 0; i < visible.length; i++) {
    const { face, lum } = visible[i];
    const [a, b, c] = face;
    ctx.beginPath();
    ctx.moveTo(px[a], py[a]);
    ctx.lineTo(px[b], py[b]);
    ctx.lineTo(px[c], py[c]);
    ctx.closePath();
    ctx.fillStyle = shadeRgb(rgb, lum);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function PolygonSpendVfx() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<FlyingTetra[]>([]);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);
  const nextParticleIdRef = useRef<number>(1);
  const [bursts, setBursts] = useState<ImpactBurst[]>([]);

  useEffect(() => {
    const timers = new Set<number>();

    const resizeCanvas = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
      }
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const tick = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        rafRef.current = null;
        return;
      }
      resizeCanvas();
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafRef.current = null;
        return;
      }

      const dt = lastFrameRef.current > 0 ? Math.min(0.05, Math.max(0.004, (now - lastFrameRef.current) / 1000)) : 1 / 60;
      lastFrameRef.current = now;

      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      const list = particlesRef.current;
      const alive: FlyingTetra[] = [];

      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        const elapsed = now - p.startTimeMs - p.delayMs;
        if (elapsed < 0) {
          alive.push(p);
          continue;
        }
        const rawU = elapsed / p.durationMs;
        if (rawU >= 1) continue;

        const eased = easeDynamicArc(rawU);
        const [x, y] = evalQuadBezier(p.x0, p.y0, p.cx, p.cy, p.x1, p.y1, eased);

        p.trail.push({ x, y });
        if (p.trail.length > 5) p.trail.shift();

        // Depth wobble along flight arc for lively 3D presence
        const depthPulse = Math.sin(rawU * Math.PI);
        const alpha = rawU < 0.1 ? rawU / 0.1 : rawU > 0.86 ? Math.max(0, (1 - rawU) / 0.14) : 1;
        const scale =
          rawU < 0.18
            ? 0.45 + (p.peakPop - 0.45) * (rawU / 0.18)
            : p.peakPop * (1 - 0.25 * Math.pow((rawU - 0.18) / 0.82, 1.5)) + depthPulse * 0.14;

        p.rx += p.vrx * dt;
        p.ry += p.vry * dt;
        p.rz += p.vrz * dt;

        // Crisp tapering motion wake connecting recent arc positions
        if (p.trail.length >= 2) {
          ctx.lineCap = 'round';
          ctx.strokeStyle = p.trailHex;
          for (let ti = 1; ti < p.trail.length; ti++) {
            const frac = ti / (p.trail.length - 1);
            ctx.beginPath();
            ctx.moveTo(p.trail[ti - 1].x, p.trail[ti - 1].y);
            ctx.lineTo(p.trail[ti].x, p.trail[ti].y);
            ctx.globalAlpha = alpha * frac * 0.36;
            ctx.lineWidth = Math.max(0.8, p.size * 0.34 * frac);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }

        drawTetra3D(ctx, x, y, p.size * scale, p.rx, p.ry, p.rz, p.rgb, alpha);
        alive.push(p);
      }

      particlesRef.current = alive;
      if (alive.length > 0) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        rafRef.current = null;
        lastFrameRef.current = 0;
      }
    };

    const ensureLoop = () => {
      if (rafRef.current === null) {
        lastFrameRef.current = 0;
        rafRef.current = window.requestAnimationFrame(tick);
      }
    };

    const unsub = subscribePolygonSpendVfx((ev: PolygonSpendVfxEvent) => {
      const existingCount = particlesRef.current.length;
      const desiredCount = Math.min(MAX_RENDERED_POLYGONS, ev.polygonCount);
      // Never truncate/reset mid-flight tetrahedrons on spam clicks; trim only excess new spawns if near cap
      const remainingBudget = MAX_ACTIVE_PARTICLES - existingCount;
      const renderCount =
        remainingBudget >= desiredCount
          ? desiredCount
          : Math.min(desiredCount, Math.max(0, remainingBudget));

      const dx = ev.targetX - ev.sourceX;
      const dy = ev.targetY - ev.sourceY;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = -dy / dist;
      const ny = dx / dist;

      const palette = [ev.color, '#FACC15', '#38BDF8', '#F8FAFC'];
      const now = performance.now();
      let maxEndMs = 0;

      const created: FlyingTetra[] = [];
      for (let i = 0; i < renderCount; i++) {
        const t = renderCount > 1 ? i / (renderCount - 1) : 0.5;
        const sideSign = i % 2 === 0 ? 1 : -1;
        const arcLift = Math.min(165, Math.max(48, dist * 0.3));
        const lateral =
          (34 + Math.abs(Math.sin(i * 1.7 + ev.id)) * 58 + Math.random() * 34) * sideSign;
        const cx =
          ev.sourceX + dx * (0.3 + Math.random() * 0.32) + nx * (lateral + sideSign * arcLift * 0.42);
        const cy =
          ev.sourceY + dy * (0.3 + Math.random() * 0.32) + ny * (lateral * 0.6) - 42;

        // Compact rhythmic ribbon launch for dynamic flow
        const staggerSpan = Math.min(440, 110 + renderCount * 8);
        const delayMs = Math.round(t * staggerSpan + Math.random() * 22);
        const durationMs = Math.round(480 + Math.random() * 190);
        maxEndMs = Math.max(maxEndMs, delayMs + durationMs);

        const hex = palette[i % palette.length];
        created.push({
          id: nextParticleIdRef.current++,
          x0: ev.sourceX + (Math.random() - 0.5) * 16,
          y0: ev.sourceY + (Math.random() - 0.5) * 16,
          cx,
          cy,
          x1: ev.targetX + (Math.random() - 0.5) * 10,
          y1: ev.targetY + (Math.random() - 0.5) * 10,
          delayMs,
          durationMs,
          startTimeMs: now,
          size: renderCount > 45 ? 7.2 : 8.8,
          rx: Math.random() * Math.PI * 2,
          ry: Math.random() * Math.PI * 2,
          rz: Math.random() * Math.PI * 2,
          vrx: sideSign * (4.5 + Math.random() * 5.2),
          vry: sideSign * (5.2 + Math.random() * 6.0),
          vrz: (Math.random() - 0.5) * 7.5,
          rgb: parseHexToRgb(hex),
          trailHex: hex,
          trail: [],
          peakPop: 1.12 + Math.random() * 0.24,
        });
      }

      if (created.length > 0) {
        for (let i = 0; i < created.length; i++) {
          particlesRef.current.push(created[i]);
        }
        ensureLoop();
      }

      const burstKey = `burst-${ev.id}`;
      const newBurst: ImpactBurst = {
        key: burstKey,
        x: ev.targetX,
        y: ev.targetY,
        cost: ev.cost,
        polygonCount: ev.polygonCount,
        color: ev.color,
      };
      setBursts((prev) => [...prev.slice(-(MAX_ACTIVE_BURSTS - 1)), newBurst]);

      const burstTimer = window.setTimeout(() => {
        timers.delete(burstTimer);
        setBursts((prev) => prev.filter((b) => b.key !== burstKey));
      }, Math.max(920, maxEndMs + 220));
      timers.add(burstTimer);
    });

    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    return () => {
      unsub();
      window.removeEventListener('resize', resizeCanvas);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      for (const id of timers) window.clearTimeout(id);
      timers.clear();
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-[9999] pointer-events-none overflow-hidden"
      aria-hidden="true"
    >
      <style>{`
        @keyframes mgPolyShock {
          0% {
            transform: translate(-50%, -50%) scale(0.28);
            opacity: 0.92;
          }
          100% {
            transform: translate(-50%, -50%) scale(2.6);
            opacity: 0;
          }
        }
        @keyframes mgPolyLabel {
          0% {
            transform: translate(-50%, -50%) scale(0.75);
            opacity: 0;
          }
          18% {
            transform: translate(-50%, -92%) scale(1.1);
            opacity: 1;
          }
          80% {
            transform: translate(-50%, -180%) scale(1);
            opacity: 1;
          }
          100% {
            transform: translate(-50%, -220%) scale(0.92);
            opacity: 0;
          }
        }
      `}</style>

      <canvas ref={canvasRef} className="fixed inset-0 pointer-events-none" />

      {bursts.map((b) => (
        <div key={b.key} className="fixed inset-0 pointer-events-none">
          <div
            className="fixed rounded-full border-[3px]"
            style={{
              left: b.x,
              top: b.y,
              width: 46,
              height: 46,
              borderColor: b.color,
              boxShadow: '0 0 0 2px #0E0E10',
              animation: 'mgPolyShock 540ms cubic-bezier(0.16, 1, 0.3, 1) 160ms both',
            }}
          />
          <div
            className="fixed px-2 py-0.5 bg-[#0E0E10] text-[#FACC15] border-2 border-[#FFFFFF] shadow-[0_3px_0_#0E0E10] font-mono text-[11px] font-black tabular-nums whitespace-nowrap"
            style={{
              left: b.x,
              top: b.y,
              animation: 'mgPolyLabel 860ms cubic-bezier(0.16, 1, 0.3, 1) 80ms both',
            }}
          >
            -{b.cost.toLocaleString()} ▲
          </div>
        </div>
      ))}
    </div>
  );
}
