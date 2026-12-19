import type { CSSProperties } from 'react';
import { getUnlockTierForLevel } from '../game/progression';
import { PolygonResourceIcon } from './AstralIcons';

export type PolygonBadgeVariant =
  | 'reward'
  | 'affordable'
  | 'unaffordable'
  | 'locked'
  | 'claimed';

export type PurchaseVisualState =
  | 'locked'
  | 'unaffordable'
  | 'affordable'
  | 'owned'
  | 'equipped';

export function formatPolygonAmount(amount: number, lang: 'fr' | 'en' = 'fr', compact = false): string {
  const n = Math.max(0, Math.round(amount));
  if (compact) {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
    if (n >= 100_000) return `${Math.round(n / 1000)}k`;
    if (n >= 10_000) return `${(n / 1000).toFixed(1)}k`;
  }
  return n.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US');
}

export function PolygonBadge({
  amount,
  variant = 'reward',
  prefix,
  size = 'sm',
  lang = 'fr',
  compact = false,
  className = '',
}: {
  amount: number;
  variant?: PolygonBadgeVariant;
  prefix?: '+' | '-' | '';
  size?: 'xs' | 'sm' | 'md';
  lang?: 'fr' | 'en';
  compact?: boolean;
  className?: string;
}) {
  const effectivePrefix = prefix ?? (variant === 'reward' || variant === 'claimed' ? '+' : '');
  const formatted = formatPolygonAmount(amount, lang, compact);

  const sizeClass =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[9.5px] gap-1'
      : size === 'md'
        ? 'px-2.5 py-1 text-xs gap-1.5'
        : 'px-2 py-0.5 text-[10.5px] gap-1';

  const iconSize = size === 'xs' ? 10 : size === 'md' ? 13 : 11;

  const toneClass: Record<PolygonBadgeVariant, string> = {
    reward:
      'bg-[#FEF08A] text-[#0E0E10] border-[1.5px] border-[#0E0E10] shadow-[0_2px_0_#0E0E10]',
    affordable:
      'bg-[#0E0E10] text-[#FACC15] border-[1.5px] border-[#0E0E10] shadow-[0_2px_0_#CA8A04]',
    unaffordable:
      'bg-[#FEF2F2] text-[#B91C1C] border-[1.5px] border-[#DC2626]',
    locked:
      'bg-[#E4E4E7] text-[#52525B] border-[1.5px] border-[#A1A1AA]',
    claimed:
      'bg-[#ECFDF5] text-[#047857] border-[1.5px] border-[#059669]/50',
  };

  return (
    <span
      className={`inline-flex items-center font-mono font-extrabold leading-none tabular-nums whitespace-nowrap shrink-0 ${sizeClass} ${toneClass[variant]} ${className}`}
    >
      {variant === 'claimed' && (
        <svg width={iconSize - 1} height={iconSize - 1} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M3 8.5L6.5 12L13 4.5"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="square"
            strokeLinejoin="miter"
          />
        </svg>
      )}
      <span>
        {effectivePrefix}
        {formatted}
      </span>
      <PolygonResourceIcon size={iconSize} animate={false} />
    </span>
  );
}

export const LOCKED_HATCH_STYLE: CSSProperties = {
  backgroundImage:
    'repeating-linear-gradient(-45deg, rgba(14,14,16,0.045) 0px, rgba(14,14,16,0.045) 6px, transparent 6px, transparent 12px)',
};

export function getPurchaseSurfaceClasses(state: PurchaseVisualState): string {
  switch (state) {
    case 'equipped':
      return 'bg-[#FFFFFF] text-[#0E0E10] border-[#0E0E10] ring-2 ring-[#0E0E10] shadow-[0_3px_0_#0E0E10]';
    case 'owned':
      return 'bg-[#FFFFFF] text-[#0E0E10] border-[#0E0E10]/85 shadow-[0_2px_0_#0E0E10] hover:bg-[#F7F7F5]';
    case 'affordable':
      return 'bg-[#FFFFFF] text-[#0E0E10] border-[#0E0E10] shadow-[0_3px_0_#CA8A04] hover:bg-[#FEFCE8] cursor-pointer';
    case 'unaffordable':
      return 'bg-[#F4F4F2] text-[#3F3F46] border-[#DC2626]/55 opacity-85 cursor-not-allowed';
    case 'locked':
      return 'bg-[#E6E6E3] text-[#52525B] border-[#A1A1AA] border-dashed opacity-70 cursor-not-allowed';
  }
}

export function PurchaseStateCornerGlyph({
  state,
  unlockLevel,
  size = 13,
}: {
  state: PurchaseVisualState;
  unlockLevel?: number;
  size?: number;
}) {
  const reqTier = unlockLevel !== undefined ? getUnlockTierForLevel(unlockLevel) : 0;
  if (state === 'equipped') {
    return (
      <span
        className="inline-flex items-center justify-center w-5 h-5 bg-[#0E0E10] text-[#FFFFFF] border border-[#0E0E10] shrink-0"
        aria-hidden="true"
      >
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <path d="M3 8.5L6.5 12L13 4.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" />
        </svg>
      </span>
    );
  }
  if (state === 'owned') {
    return (
      <span
        className="inline-flex items-center justify-center w-5 h-5 bg-[#ECFDF5] text-[#059669] border border-[#059669]/60 shrink-0"
        aria-hidden="true"
      >
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <path d="M3 8.5L6.5 12L13 4.5" stroke="currentColor" strokeWidth="2.3" strokeLinecap="square" />
        </svg>
      </span>
    );
  }
  if (state === 'affordable') {
    return (
      <span
        className="inline-flex items-center justify-center w-5 h-5 bg-[#FACC15] text-[#0E0E10] border border-[#0E0E10] shrink-0"
        aria-hidden="true"
      >
        <svg width={size - 1} height={size - 1} viewBox="0 0 16 16" fill="none">
          <path d="M8 2.2L13.2 8L8 13.8L2.8 8L8 2.2Z" fill="currentColor" />
        </svg>
      </span>
    );
  }
  if (state === 'unaffordable') {
    return (
      <span
        className="inline-flex items-center justify-center w-5 h-5 bg-[#FEF2F2] text-[#DC2626] border border-[#DC2626]/70 shrink-0"
        aria-hidden="true"
      >
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="5.4" stroke="currentColor" strokeWidth="1.9" />
          <path d="M4.3 11.7L11.7 4.3" stroke="currentColor" strokeWidth="1.9" />
        </svg>
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1 px-1.5 h-5 bg-[#D4D4D8] text-[#3F3F46] border border-[#71717A]/60 font-mono text-[9.5px] font-extrabold tabular-nums shrink-0"
      aria-hidden="true"
    >
      <svg width={size - 2} height={size - 2} viewBox="0 0 20 20" fill="none">
        <rect x="4" y="9" width="12" height="8.5" rx="1.2" stroke="currentColor" strokeWidth="2" />
        <path d="M6.5 9V6.5a3.5 3.5 0 0 1 7 0V9" stroke="currentColor" strokeWidth="2" />
      </svg>
      {reqTier > 0 && <span>P.{reqTier}</span>}
    </span>
  );
}
