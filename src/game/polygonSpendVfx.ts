export interface PolygonSpendVfxEvent {
  id: number;
  cost: number;
  /** Exact flying polygon count = Math.max(1, Math.round(cost / 10)) */
  polygonCount: number;
  sourceX: number;
  sourceY: number;
  targetX: number;
  targetY: number;
  color: string;
}

type Listener = (ev: PolygonSpendVfxEvent) => void;

const listeners = new Set<Listener>();
let nextVfxId = 1;

export function subscribePolygonSpendVfx(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function resolvePolygonWalletCenter(): { x: number; y: number } {
  if (typeof document !== 'undefined') {
    const wallets = Array.from(
      document.querySelectorAll<HTMLElement>('[data-polygon-wallet="true"]')
    );
    for (const el of wallets) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        return {
          x: rect.left + rect.width * 0.5,
          y: rect.top + rect.height * 0.5,
        };
      }
    }
  }
  const w = typeof window !== 'undefined' ? window.innerWidth : 1024;
  return { x: w * 0.25, y: 48 };
}

export function emitPolygonSpendVfx(params: {
  cost: number;
  targetEl?: Element | null;
  targetRect?: DOMRect | null;
  targetX?: number;
  targetY?: number;
  sourceX?: number;
  sourceY?: number;
  color?: string;
}): void {
  if (!Number.isFinite(params.cost) || params.cost <= 0) return;
  const cost = Math.round(params.cost);
  // Exact rule: 1 flying polygon per 10 spent (e.g. 160 -> 16 polygons)
  const polygonCount = Math.max(1, Math.round(cost / 10));

  const fallbackTargetX = typeof window !== 'undefined' ? window.innerWidth * 0.5 : 512;
  const fallbackTargetY = typeof window !== 'undefined' ? window.innerHeight * 0.5 : 384;

  let targetX = params.targetX ?? fallbackTargetX;
  let targetY = params.targetY ?? fallbackTargetY;
  const rect = params.targetRect ?? (params.targetEl ? params.targetEl.getBoundingClientRect() : null);
  if (rect && rect.width > 0 && rect.height > 0) {
    targetX = rect.left + rect.width * 0.5;
    targetY = rect.top + rect.height * 0.5;
  }

  let sourceX = params.sourceX;
  let sourceY = params.sourceY;
  if (sourceX === undefined || sourceY === undefined) {
    const src = resolvePolygonWalletCenter();
    sourceX = src.x;
    sourceY = src.y;
  }

  const event: PolygonSpendVfxEvent = {
    id: nextVfxId++,
    cost,
    polygonCount,
    sourceX,
    sourceY,
    targetX,
    targetY,
    color: params.color ?? '#0EA5E9',
  };

  for (const listener of listeners) {
    listener(event);
  }
}
