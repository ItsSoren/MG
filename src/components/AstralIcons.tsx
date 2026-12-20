import { useState } from 'react';
import { GAME_VERSION } from '../game/version';
import type { MeritSkillId, MeritTier } from '../game/types';

const ICON_BASE = `${import.meta.env.BASE_URL}assets/icons/`;
const ICON_VER = `?v=${GAME_VERSION}`;

interface AstralSkillLogoProps {
  id: MeritSkillId;
  size?: number;
  accentHex?: string;
}

export function AstralSkillLogo({
  id,
  size = 34,
  accentHex = '#18181B',
}: AstralSkillLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!imgFailed) {
    return (
      <img
        src={`${ICON_BASE}astral_${id}.png${ICON_VER}`}
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="inline-block shrink-0 object-contain select-none pointer-events-none"
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      fill="none"
      aria-hidden="true"
      className="overflow-visible"
    >
      <g>
        {id === 'vitality' && (
          <>
            <polygon
              points="22,4 37,13 37,31 22,40 7,31 7,13"
              fill={accentHex}
              fillOpacity="0.16"
              stroke="#0E0E10"
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <polygon
              points="22,9 32,15 32,29 22,35 12,29 12,15"
              stroke={accentHex}
              strokeWidth="1.6"
              fill="#FFFFFF"
              fillOpacity="0.85"
            />
            <path
              d="M22 14v16M14 22h16"
              stroke="#0E0E10"
              strokeWidth="3.1"
              strokeLinecap="round"
            />
            <circle cx="22" cy="22" r="2.8" fill={accentHex} stroke="#0E0E10" strokeWidth="1.4" />
          </>
        )}

        {id === 'might' && (
          <>
            <polygon
              points="22,3 27,16 40,22 27,28 22,41 17,28 4,22 17,16"
              fill={accentHex}
              fillOpacity="0.2"
              stroke="#0E0E10"
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <polygon
              points="22,10 25,19 34,22 25,25 22,34 19,25 10,22 19,19"
              fill="#FFFFFF"
              stroke={accentHex}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <circle cx="22" cy="22" r="3" fill="#0E0E10" />
          </>
        )}

        {id === 'haste' && (
          <>
            <circle
              cx="22"
              cy="22"
              r="16.5"
              fill={accentHex}
              fillOpacity="0.14"
              stroke="#0E0E10"
              strokeWidth="2.2"
              strokeDasharray="6 3.2"
            />
            <circle cx="22" cy="22" r="12" stroke={accentHex} strokeWidth="1.5" fill="#FFFFFF" fillOpacity="0.7" />
            <path
              d="M25 8L13 23h8l-3 13 13-16h-8.5L25 8z"
              fill={accentHex}
              stroke="#0E0E10"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
          </>
        )}

        {id === 'velocity' && (
          <>
            <polygon
              points="18,8 39,22 18,36 24,22"
              fill={accentHex}
              fillOpacity="0.22"
              stroke="#0E0E10"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M5 14h15M4 22h24M8 30h14"
              stroke="#0E0E10"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <polygon
              points="26,15 38,22 26,29 29.5,22"
              fill="#FFFFFF"
              stroke="#0E0E10"
              strokeWidth="2"
              strokeLinejoin="round"
            />
          </>
        )}

        {id === 'amplitude' && (
          <>
            <circle
              cx="22"
              cy="22"
              r="17"
              stroke={accentHex}
              strokeWidth="2.1"
              fill={accentHex}
              fillOpacity="0.12"
            />
            <circle
              cx="22"
              cy="22"
              r="11"
              fill="#FFFFFF"
              stroke="#0E0E10"
              strokeWidth="2.2"
            />
            <path
              d="M22 4v6M22 34v6M4 22h6M34 22h6"
              stroke="#0E0E10"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="22" cy="22" r="4.2" fill={accentHex} stroke="#0E0E10" strokeWidth="1.6" />
          </>
        )}

        {id === 'compression' && (
          <>
            <rect
              x="6"
              y="6"
              width="32"
              height="32"
              stroke="#0E0E10"
              strokeWidth="2"
              strokeDasharray="4 3"
              fill={accentHex}
              fillOpacity="0.1"
            />
            <rect
              x="14"
              y="14"
              width="16"
              height="16"
              fill="#FFFFFF"
              stroke="#0E0E10"
              strokeWidth="2.5"
            />
            <path
              d="M7 7l6 6M37 7l-6 6M7 37l6-6M37 37l-6-6"
              stroke="#0E0E10"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <rect x="19" y="19" width="6" height="6" fill="#0E0E10" />
          </>
        )}

        {id === 'siphon' && (
          <>
            <circle
              cx="22"
              cy="22"
              r="16.5"
              fill={accentHex}
              fillOpacity="0.14"
              stroke={accentHex}
              strokeWidth="1.8"
            />
            <path
              d="M22 7C13 7 7 13.5 7 22c0 8.5 6.5 15 15 15s15-6.5 15-15"
              stroke="#0E0E10"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M22 12c-5.5 0-10 4.5-10 10s4.5 10 10 10 10-4.5 10-10"
              stroke={accentHex}
              strokeWidth="2.3"
              strokeLinecap="round"
            />
            <circle cx="22" cy="22" r="4.5" fill="#0E0E10" />
            <circle cx="34.5" cy="11" r="3" fill={accentHex} stroke="#0E0E10" strokeWidth="1.6" />
          </>
        )}

        {id === 'pact_swarm' && (
          <>
            <polygon
              points="22,6 29,18 15,18"
              fill={accentHex}
              stroke="#0E0E10"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <polygon
              points="12,21 19,33 5,33"
              fill="#FFFFFF"
              stroke="#0E0E10"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <polygon
              points="32,21 39,33 25,33"
              fill="#FFFFFF"
              stroke="#0E0E10"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <circle cx="22" cy="24" r="3.4" fill="#0E0E10" />
          </>
        )}

        {id === 'pact_ascension' && (
          <>
            <polygon
              points="22,4 38,22 22,40 6,22"
              fill={accentHex}
              fillOpacity="0.18"
              stroke="#0E0E10"
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <polygon
              points="22,10 31,22 22,34 13,22"
              fill="#FFFFFF"
              stroke={accentHex}
              strokeWidth="1.6"
            />
            <path
              d="M22 30V14M16 19l6-6 6 6"
              stroke="#0E0E10"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}

        {id === 'pact_void' && (
          <>
            <polygon
              points="22,5 37,33 7,33"
              fill={accentHex}
              fillOpacity="0.18"
              stroke="#0E0E10"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <polygon
              points="22,39 37,11 7,11"
              fill="#FFFFFF"
              fillOpacity="0.72"
              stroke="#0E0E10"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="22" cy="22" r="4.2" fill={accentHex} stroke="#0E0E10" strokeWidth="1.8" />
          </>
        )}
      </g>
    </svg>
  );
}

interface MeritOrbVisualProps {
  tier: MeritTier;
  size?: number;
}

export function MeritOrbVisual({ tier, size = 24 }: MeritOrbVisualProps) {
  const palette =
    tier === 'ultimate'
      ? {
          core: '#F5D0FE',
          mid: '#D946EF',
          edge: '#9333EA',
          halo: 'rgba(217, 70, 239, 0.52)',
          ink: '#0E0E10',
        }
      : tier === 'powerful'
        ? {
            core: '#E0F2FE',
            mid: '#38BDF8',
            edge: '#0284C7',
            halo: 'rgba(56, 189, 248, 0.48)',
            ink: '#0E0E10',
          }
        : {
            core: '#CCFBF1',
            mid: '#2DD4BF',
            edge: '#0D9488',
            halo: 'rgba(45, 212, 191, 0.45)',
            ink: '#0E0E10',
          };

  const gradId = `merit-orb-sphere-${tier}`;
  const auraId = `merit-orb-aura-${tier}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="inline-block shrink-0"
      style={{ filter: `drop-shadow(0 0 ${Math.max(2, Math.round(size * 0.18))}px ${palette.halo})` }}
    >
      <defs>
        <radialGradient id={auraId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={palette.mid} stopOpacity="0.65" />
          <stop offset="68%" stopColor={palette.mid} stopOpacity="0.22" />
          <stop offset="100%" stopColor={palette.mid} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={gradId} cx="36%" cy="32%" r="68%" fx="34%" fy="30%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="28%" stopColor={palette.core} />
          <stop offset="72%" stopColor={palette.mid} />
          <stop offset="100%" stopColor={palette.edge} />
        </radialGradient>
      </defs>
      {/* Soft luminous radial aura */}
      <circle cx="12" cy="12" r="11.4" fill={`url(#${auraId})`} />
      {/* Luminous sphere core */}
      <circle
        cx="12"
        cy="12"
        r="9.2"
        fill={`url(#${gradId})`}
        stroke={palette.ink}
        strokeWidth="1.5"
      />
      {/* Specular gleam */}
      <ellipse
        cx="9.2"
        cy="7.8"
        rx="3.1"
        ry="1.55"
        transform="rotate(-24 9.2 7.8)"
        fill="#FFFFFF"
        fillOpacity="0.68"
      />
      {/* Crisp double-struck "M" emblem matching 3D floor orbs */}
      <g transform="translate(12 12) scale(0.68) translate(-12 -12)">
        <path
          d="M4.5 19V5H6.8L12 14.5L17.2 5H19.5V19"
          stroke={palette.ink}
          strokeWidth="2.1"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        <path
          d="M6.7 19V7.8M17.3 19V7.8M3.3 5H7.5M16.5 5H20.7M3.3 19H7.7M16.3 19H20.7"
          stroke={palette.ink}
          strokeWidth="1.55"
          strokeLinecap="square"
        />
      </g>
    </svg>
  );
}

export { Polygon3DIcon as PolygonResourceIcon } from './Polygon3DIcon';

