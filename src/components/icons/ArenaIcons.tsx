import { useId } from 'react';
import type { SpawnArenaId } from '../../game/types';

export interface ArenaVectorIconProps {
  arenaId: SpawnArenaId;
  size?: number;
  className?: string;
}

/**
 * Detailed isometric 3D matte-clay emblems for the 5 arenas.
 * Colors and architectural forms strictly mirror each arena's actual in-game biome palette.
 */
export function ArenaVectorIcon({ arenaId, size = 24, className = '' }: ArenaVectorIconProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const g = (name: string) => `mg_ar_${uid}_${name}`;
  const ink = '#0E0E10';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`inline-block shrink-0 select-none pointer-events-none ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={g('halo')} cx="50%" cy="54%" r="50%">
          <stop
            offset="0%"
            stopColor={
              arenaId === 'base'
                ? '#3B82F6'
                : arenaId === 'fog_desert'
                  ? '#F59E0B'
                  : arenaId === 'abyss'
                    ? '#6366F1'
                    : arenaId === 'colossal_island'
                      ? '#10B981'
                      : arenaId === 'hourglass_sanctum'
                        ? '#D4AF37'
                        : '#F43F5E'
            }
            stopOpacity="0.42"
          />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={g('cubeTop')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="100%" stopColor="#DBEAFE" />
        </linearGradient>
        <linearGradient id={g('cubeLeft')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#64748B" />
        </linearGradient>
        <linearGradient id={g('cubeRight')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
        <linearGradient id={g('sandLight')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FEF3C7" />
          <stop offset="100%" stopColor="#D9C398" />
        </linearGradient>
        <linearGradient id={g('sandDark')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#B45309" />
          <stop offset="100%" stopColor="#78350F" />
        </linearGradient>
        <linearGradient id={g('torusRim')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#C7D2FE" />
          <stop offset="50%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#312E81" />
        </linearGradient>
        <linearGradient id={g('jadeTop')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ECFDF5" />
          <stop offset="100%" stopColor="#6EE7B7" />
        </linearGradient>
        <linearGradient id={g('jadeDark')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#059669" />
          <stop offset="100%" stopColor="#064E3B" />
        </linearGradient>
        <linearGradient id={g('pylonFront')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F1F5F9" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>
        <linearGradient id={g('pylonSide')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#64748B" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
        <linearGradient id={g('chronoGold')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#D4AF37" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
        <linearGradient id={g('chronoGlass')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#BAE6FD" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
      </defs>

      <circle cx="32" cy="34" r="27" fill={`url(#${g('halo')})`} />

      {/* 1. base — Royaume des Cubes (matte-clay orthogonal plinths + azure accent core) */}
      {arenaId === 'base' && (
        <g>
          {/* Soft ground contact shadow */}
          <ellipse cx="32" cy="54" rx="22" ry="6" fill="#0E0E10" opacity="0.16" />
          {/* Back stepped plinth */}
          <g transform="translate(18,7)">
            <polygon points="14,0 28,8 14,16 0,8" fill="#E4E5E8" stroke={ink} strokeWidth="1.9" strokeLinejoin="round" />
            <polygon points="0,8 14,16 14,32 0,24" fill="#94A3B8" stroke={ink} strokeWidth="1.9" strokeLinejoin="round" />
            <polygon points="14,16 28,8 28,24 14,32" fill="#64748B" stroke={ink} strokeWidth="1.9" strokeLinejoin="round" />
            <polygon points="14,4 21,8 14,12 7,8" fill="#60A5FA" opacity="0.85" stroke={ink} strokeWidth="1.1" />
          </g>
          {/* Left slate cube */}
          <g transform="translate(6,25)">
            <polygon points="13,0 26,7.5 13,15 0,7.5" fill="#F1F5F9" stroke={ink} strokeWidth="1.9" strokeLinejoin="round" />
            <polygon points="0,7.5 13,15 13,29 0,21.5" fill={`url(#${g('cubeLeft')})`} stroke={ink} strokeWidth="1.9" strokeLinejoin="round" />
            <polygon points="13,15 26,7.5 26,21.5 13,29" fill="#475569" stroke={ink} strokeWidth="1.9" strokeLinejoin="round" />
            <line x1="6.5" y1="11.2" x2="6.5" y2="25.2" stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="1" />
          </g>
          {/* Right hero cube with glowing cobalt seam */}
          <g transform="translate(30,24)">
            <polygon points="14,0 28,8 14,16 0,8" fill={`url(#${g('cubeTop')})`} stroke={ink} strokeWidth="2.1" strokeLinejoin="round" />
            <polygon points="0,8 14,16 14,31 0,23" fill="#3B82F6" stroke={ink} strokeWidth="2.1" strokeLinejoin="round" />
            <polygon points="14,16 28,8 28,23 14,31" fill={`url(#${g('cubeRight')})`} stroke={ink} strokeWidth="2.1" strokeLinejoin="round" />
            <polygon points="14,4 21,8 14,12 7,8" fill="#2563EB" stroke="#FFFFFF" strokeWidth="1.1" />
            <line x1="0" y1="15.5" x2="14" y2="23.5" stroke="#BAE6FD" strokeWidth="1.2" strokeOpacity="0.85" />
            <line x1="14" y1="23.5" x2="28" y2="15.5" stroke="#93C5FD" strokeWidth="1.1" strokeOpacity="0.65" />
          </g>
        </g>
      )}

      {/* 2. fog_desert — Cité des Tétraèdres (warm sandstone pyramids + amber edge trim) */}
      {arenaId === 'fog_desert' && (
        <g>
          <ellipse cx="32" cy="53" rx="25" ry="5.5" fill="#78350F" opacity="0.2" />
          {/* Left pyramid */}
          <polygon points="16,22 29,48 4,48" fill="#D4C29E" stroke={ink} strokeWidth="1.9" strokeLinejoin="round" />
          <polygon points="16,22 29,48 16,48" fill="#9C8662" stroke={ink} strokeWidth="1.4" strokeLinejoin="round" />
          {/* Right pyramid */}
          <polygon points="48,25 60,49 36,49" fill="#E5DAC2" stroke={ink} strokeWidth="1.9" strokeLinejoin="round" />
          <polygon points="48,25 60,49 48,49" fill="#A68B5B" stroke={ink} strokeWidth="1.4" strokeLinejoin="round" />
          {/* Central monumental tetrahedron obelisk */}
          <polygon points="32,6 50,51 14,51" fill={`url(#${g('sandLight')})`} stroke={ink} strokeWidth="2.3" strokeLinejoin="round" />
          <polygon points="32,6 50,51 32,51" fill={`url(#${g('sandDark')})`} stroke={ink} strokeWidth="1.8" strokeLinejoin="round" />
          <polygon points="32,6 23,32 32,51" fill="#FFFFFF" opacity="0.34" />
          {/* Amber energy band & floating capstone */}
          <polygon points="22.5,36 41.5,36 43,39.5 21,39.5" fill="#F59E0B" stroke={ink} strokeWidth="1.2" />
          <polygon points="32,14 37,26 27,26" fill="#FBBF24" stroke={ink} strokeWidth="1.1" />
        </g>
      )}

      {/* 3. abyss — Arène des Tores (dark slate indigo sanctuary ring + luminous violet arc) */}
      {arenaId === 'abyss' && (
        <g>
          {/* Base shadow */}
          <ellipse cx="32" cy="49" rx="23" ry="6" fill="#09090B" opacity="0.35" />
          {/* Outer horizontal torus disc */}
          <ellipse cx="32" cy="36" rx="24" ry="14" fill="#1E2438" stroke={ink} strokeWidth="2.3" />
          <ellipse cx="32" cy="34.5" rx="20.5" ry="11.5" fill="#3B4664" stroke="#818CF8" strokeWidth="1.4" />
          <ellipse cx="32" cy="34.5" rx="14.5" ry="7.6" fill={`url(#${g('torusRim')})`} stroke={ink} strokeWidth="1.6" />
          <ellipse cx="32" cy="34.5" rx="9.5" ry="4.8" fill="#161C2C" stroke="#C7D2FE" strokeWidth="1.2" />
          {/* Tilted orbital halo ring */}
          <g transform="rotate(-22 32 27)">
            <path d="M 12 27 A 20 9.5 0 0 1 52 27" stroke={ink} strokeWidth="6.4" strokeLinecap="round" fill="none" />
            <path d="M 12 27 A 20 9.5 0 0 1 52 27" stroke="#6366F1" strokeWidth="3.8" strokeLinecap="round" fill="none" />
            <path d="M 15 24 A 18 8 0 0 1 46 23" stroke="#E0E7FF" strokeWidth="1.3" strokeLinecap="round" fill="none" />
          </g>
          {/* Central suspended beacon core */}
          <polygon points="32,14 37,22 32,30 27,22" fill="#818CF8" stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
          <polygon points="32,14 37,22 32,22" fill="#E0E7FF" />
          <circle cx="32" cy="22" r="2.2" fill="#FFFFFF" />
        </g>
      )}

      {/* 4. colossal_island — Citadelle des Octaèdres (pale marble diamond plateau + emerald crystal) */}
      {arenaId === 'colossal_island' && (
        <g>
          {/* Dark chasm shadow under island */}
          <polygon points="32,57 54,44 32,35 10,44" fill="#0F172A" opacity="0.34" />
          {/* Floating stepped plateau base */}
          <polygon points="32,26 56,39 32,52 8,39" fill="#D4DFDA" stroke={ink} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="8,39 32,52 32,58 8,45" fill="#7A8D85" stroke={ink} strokeWidth="1.8" strokeLinejoin="round" />
          <polygon points="56,39 32,52 32,58 56,45" fill="#566A62" stroke={ink} strokeWidth="1.8" strokeLinejoin="round" />
          {/* Side shard crystals */}
          <polygon points="15,23 20,31 15,39 10,31" fill="#34D399" stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
          <polygon points="49,23 54,31 49,39 44,31" fill="#10B981" stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
          {/* Hero central faceted octahedron */}
          <polygon points="32,5 46,27 32,48 18,27" fill="#10B981" stroke={ink} strokeWidth="2.3" strokeLinejoin="round" />
          <polygon points="32,5 46,27 32,27" fill={`url(#${g('jadeTop')})`} stroke={ink} strokeWidth="1.3" strokeLinejoin="round" />
          <polygon points="32,5 18,27 32,27" fill="#A7F3D0" stroke={ink} strokeWidth="1.3" strokeLinejoin="round" />
          <polygon points="32,27 46,27 32,48" fill={`url(#${g('jadeDark')})`} stroke={ink} strokeWidth="1.3" strokeLinejoin="round" />
          <polygon points="32,27 18,27 32,48" fill="#047857" stroke={ink} strokeWidth="1.3" strokeLinejoin="round" />
          <circle cx="32" cy="27" r="2.8" fill="#FFFFFF" stroke={ink} strokeWidth="1" />
        </g>
      )}

      {/* 5. columns_zone — Les Pylônes (slate architectural monoliths + crimson accent bands) */}
      {arenaId === 'columns_zone' && (
        <g>
          <ellipse cx="32" cy="54" rx="25" ry="5" fill="#0E0E10" opacity="0.2" />
          {/* Left pylon */}
          <g>
            <polygon points="10,20 19,16 19,51 10,48" fill="#CBD5E1" stroke={ink} strokeWidth="1.8" strokeLinejoin="round" />
            <polygon points="19,16 26,20 26,48 19,51" fill="#64748B" stroke={ink} strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="11.5" y1="26" x2="18" y2="23.5" stroke="#E11D48" strokeWidth="2.4" />
          </g>
          {/* Right pylon */}
          <g>
            <polygon points="38,20 45,16 45,51 38,48" fill="#E2E8F0" stroke={ink} strokeWidth="1.8" strokeLinejoin="round" />
            <polygon points="45,16 54,20 54,48 45,51" fill="#475569" stroke={ink} strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="46" y1="24" x2="52.5" y2="26.5" stroke="#F43F5E" strokeWidth="2.4" />
          </g>
          {/* Hero center monumental pylon */}
          <g>
            <polygon points="22,12 32,7 42,12 32,17" fill="#FFFFFF" stroke={ink} strokeWidth="2" strokeLinejoin="round" />
            <polygon points="22,12 32,17 32,56 22,51" fill={`url(#${g('pylonFront')})`} stroke={ink} strokeWidth="2.1" strokeLinejoin="round" />
            <polygon points="32,17 42,12 42,51 32,56" fill={`url(#${g('pylonSide')})`} stroke={ink} strokeWidth="2.1" strokeLinejoin="round" />
            {/* Crimson glowing monolith inlays */}
            <polygon points="25,21 29.5,23.2 29.5,41 25,38.8" fill="#F43F5E" stroke={ink} strokeWidth="1.2" />
            <polygon points="34.5,23.2 39,21 39,38.8 34.5,41" fill="#9F1239" stroke={ink} strokeWidth="1.1" />
            <circle cx="32" cy="12" r="2.2" fill="#E11D48" stroke="#FFFFFF" strokeWidth="1" />
          </g>
        </g>
      )}

      {/* 6. hourglass_sanctum — Les Sabliers (gilded astrolabe ring + monumental hourglass) */}
      {arenaId === 'hourglass_sanctum' && (
        <g>
          <ellipse cx="32" cy="54" rx="22" ry="5.5" fill="#0E0E10" opacity="0.26" />
          {/* Tilted brass astrolabe orbit */}
          <ellipse
            cx="32"
            cy="32"
            rx="24"
            ry="10"
            transform="rotate(-18 32 32)"
            fill="none"
            stroke="#D4AF37"
            strokeWidth="2.4"
          />
          <ellipse
            cx="32"
            cy="32"
            rx="19"
            ry="7.2"
            transform="rotate(20 32 32)"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
          {/* Side brass rods */}
          <rect x="17" y="13" width="3" height="38" fill={`url(#${g('chronoGold')})`} stroke={ink} strokeWidth="1.4" />
          <rect x="44" y="13" width="3" height="38" fill={`url(#${g('chronoGold')})`} stroke={ink} strokeWidth="1.4" />
          {/* Upper & lower crystal bulbs */}
          <polygon points="20,14 44,14 32,32" fill="#1E293B" stroke={ink} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="32,32 44,50 20,50" fill="#0F172A" stroke={ink} strokeWidth="2" strokeLinejoin="round" />
          {/* Luminous sand & temporal blue flow */}
          <polygon points="24,18 40,18 32,29" fill="#FACC15" />
          <polygon points="32,38 39,48 25,48" fill={`url(#${g('chronoGlass')})`} />
          <line x1="32" y1="29" x2="32" y2="41" stroke="#FEF08A" strokeWidth="1.6" />
          {/* Gilded caps */}
          <rect x="14" y="9" width="36" height="5.5" rx="1" fill={`url(#${g('chronoGold')})`} stroke={ink} strokeWidth="1.8" />
          <rect x="14" y="49.5" width="36" height="5.5" rx="1" fill={`url(#${g('chronoGold')})`} stroke={ink} strokeWidth="1.8" />
          <circle cx="32" cy="32" r="2.6" fill="#FFFFFF" stroke={ink} strokeWidth="1.2" />
        </g>
      )}
    </svg>
  );
}
