import { useEffect, useState } from 'react';
import {
  subscribePolygonSpendVfx,
  type PolygonSpendVfxEvent,
} from '../game/polygonSpendVfx';

interface FlyingPolygon {
  key: string;
  x0: number;
  y0: number;
  cx: number;
  cy: number;
  x1: number;
  y1: number;
  delayMs: number;
  durationMs: number;
  size: number;
  sides: 4 | 6 | 8;
  spinDeg: number;
  color: string;
}

interface ImpactBurst {
  key: string;
  x: number;
  y: number;
  cost: number;
  polygonCount: number;
  color: string;
}

const MAX_RENDERED_POLYGONS = 140;

function polygonPoints(sides: 4 | 6 | 8): string {
  const pts: string[] = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 - Math.PI / 2;
    const x = 12 + Math.cos(a) * 10;
    const y = 12 + Math.sin(a) * 10;
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

const SHAPES: Record<4 | 6 | 8, string> = {
  4: polygonPoints(4),
  6: polygonPoints(6),
  8: polygonPoints(8),
};

export function PolygonSpendVfx() {
  const [particles, setParticles] = useState<FlyingPolygon[]>([]);
  const [bursts, setBursts] = useState<ImpactBurst[]>([]);

  useEffect(() => {
    const timers: number[] = [];

    const unsub = subscribePolygonSpendVfx((ev: PolygonSpendVfxEvent) => {
      const renderCount = Math.min(MAX_RENDERED_POLYGONS, ev.polygonCount);
      const dx = ev.targetX - ev.sourceX;
      const dy = ev.targetY - ev.sourceY;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = -dy / dist;
      const ny = dx / dist;

      const palette = [ev.color, '#FACC15', '#38BDF8', '#FFFFFF'];
      const newParticles: FlyingPolygon[] = [];
      let maxEndMs = 0;

      for (let i = 0; i < renderCount; i++) {
        const t = renderCount > 1 ? i / (renderCount - 1) : 0.5;
        const sideSign = i % 2 === 0 ? 1 : -1;
        const spread = (42 + Math.sin(i * 1.9 + ev.id) * 68 + (Math.random() - 0.5) * 44) * sideSign;
        const arcPush = Math.min(180, Math.max(45, dist * 0.28));
        const cx = ev.sourceX + dx * (0.28 + Math.random() * 0.36) + nx * (spread + sideSign * arcPush * 0.45);
        const cy = ev.sourceY + dy * (0.28 + Math.random() * 0.36) + ny * (spread * 0.7) - 34;

        // Stagger launch so a 160-cost upgrade fires a crisp rhythmic stream of 16 polygons
        const staggerSpan = Math.min(540, 140 + renderCount * 11);
        const delayMs = Math.round(t * staggerSpan + Math.random() * 26);
        const durationMs = Math.round(460 + Math.random() * 190);
        maxEndMs = Math.max(maxEndMs, delayMs + durationMs);

        const jitterX = (Math.random() - 0.5) * 18;
        const jitterY = (Math.random() - 0.5) * 18;
        const sides = ([4, 6, 8] as const)[i % 3];

        newParticles.push({
          key: `${ev.id}-${i}`,
          x0: ev.sourceX + jitterX,
          y0: ev.sourceY + jitterY,
          cx,
          cy,
          x1: ev.targetX + (Math.random() - 0.5) * 10,
          y1: ev.targetY + (Math.random() - 0.5) * 10,
          delayMs,
          durationMs,
          size: renderCount > 45 ? 11 : 14,
          sides,
          spinDeg: sideSign * (240 + Math.round(Math.random() * 260)),
          color: palette[i % palette.length],
        });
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

      setParticles((prev) => [...prev.slice(-180), ...newParticles]);
      setBursts((prev) => [...prev.slice(-8), newBurst]);

      const clearTimer = window.setTimeout(() => {
        const prefix = `${ev.id}-`;
        setParticles((prev) => prev.filter((p) => !p.key.startsWith(prefix)));
      }, maxEndMs + 140);
      timers.push(clearTimer);

      const burstTimer = window.setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.key !== burstKey));
      }, Math.max(900, maxEndMs + 280));
      timers.push(burstTimer);
    });

    return () => {
      unsub();
      for (const id of timers) window.clearTimeout(id);
    };
  }, []);

  if (particles.length === 0 && bursts.length === 0) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] pointer-events-none overflow-hidden"
      aria-hidden="true"
    >
      <style>{`
        @keyframes mgPolyFly {
          0% {
            transform: translate3d(var(--x0), var(--y0), 0) scale(0.4) rotate(0deg);
            opacity: 0;
          }
          12% {
            opacity: 1;
            transform: translate3d(
              calc(var(--x0) * 0.78 + var(--cx) * 0.22),
              calc(var(--y0) * 0.78 + var(--cy) * 0.22),
              0
            ) scale(1.25) rotate(calc(var(--spin) * 0.2));
          }
          52% {
            opacity: 1;
            transform: translate3d(
              calc(var(--x0) * 0.25 + var(--cx) * 0.5 + var(--x1) * 0.25),
              calc(var(--y0) * 0.25 + var(--cy) * 0.5 + var(--y1) * 0.25),
              0
            ) scale(1.08) rotate(calc(var(--spin) * 0.6));
          }
          92% {
            opacity: 1;
            transform: translate3d(var(--x1), var(--y1), 0) scale(0.85) rotate(var(--spin));
          }
          100% {
            opacity: 0;
            transform: translate3d(var(--x1), var(--y1), 0) scale(0.15) rotate(var(--spin));
          }
        }
        @keyframes mgPolyShock {
          0% {
            transform: translate(-50%, -50%) scale(0.25);
            opacity: 0.95;
          }
          100% {
            transform: translate(-50%, -50%) scale(2.8);
            opacity: 0;
          }
        }
        @keyframes mgPolyLabel {
          0% {
            transform: translate(-50%, -50%) scale(0.75);
            opacity: 0;
          }
          18% {
            transform: translate(-50%, -90%) scale(1.12);
            opacity: 1;
          }
          80% {
            transform: translate(-50%, -185%) scale(1);
            opacity: 1;
          }
          100% {
            transform: translate(-50%, -225%) scale(0.92);
            opacity: 0;
          }
        }
      `}</style>

      {particles.map((p) => (
        <svg
          key={p.key}
          width={p.size}
          height={p.size}
          viewBox="0 0 24 24"
          className="fixed left-0 top-0 will-change-transform drop-shadow-[0_1px_0_#0E0E10]"
          style={
            {
              marginLeft: -p.size / 2,
              marginTop: -p.size / 2,
              '--x0': `${p.x0}px`,
              '--y0': `${p.y0}px`,
              '--cx': `${p.cx}px`,
              '--cy': `${p.cy}px`,
              '--x1': `${p.x1}px`,
              '--y1': `${p.y1}px`,
              '--spin': `${p.spinDeg}deg`,
              animation: `mgPolyFly ${p.durationMs}ms cubic-bezier(0.22, 1, 0.36, 1) ${p.delayMs}ms both`,
            } as React.CSSProperties
          }
        >
          <polygon
            points={SHAPES[p.sides]}
            fill={p.color}
            stroke="#0E0E10"
            strokeWidth="2.4"
            strokeLinejoin="miter"
          />
          <polygon points={SHAPES[p.sides]} fill="#FFFFFF" opacity="0.28" transform="scale(0.55) translate(9.8, 9.8)" />
        </svg>
      ))}

      {bursts.map((b) => (
        <div key={b.key} className="fixed inset-0 pointer-events-none">
          <div
            className="fixed rounded-full border-[3px]"
            style={{
              left: b.x,
              top: b.y,
              width: 48,
              height: 48,
              borderColor: b.color,
              boxShadow: '0 0 0 2px #0E0E10',
              animation: 'mgPolyShock 560ms cubic-bezier(0.16, 1, 0.3, 1) 180ms both',
            }}
          />
          <div
            className="fixed px-2 py-0.5 bg-[#0E0E10] text-[#FACC15] border-2 border-[#FFFFFF] shadow-[0_3px_0_#0E0E10] font-mono text-[11px] font-black tabular-nums whitespace-nowrap"
            style={{
              left: b.x,
              top: b.y,
              animation: 'mgPolyLabel 860ms cubic-bezier(0.16, 1, 0.3, 1) 90ms both',
            }}
          >
            -{b.cost.toLocaleString()} ◆
          </div>
        </div>
      ))}
    </div>
  );
}
