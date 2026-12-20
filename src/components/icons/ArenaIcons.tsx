import { useId } from 'react';
import type { SpawnArenaId } from '../../game/types';

export interface ArenaVectorIconProps {
  arenaId: SpawnArenaId;
  size?: number;
  className?: string;
}

/**
 * Colorful faceted 3D isometric emblems for the 5 arenas, aligned with each world's accent palette.
 */
export function ArenaVectorIcon({ arenaId, size = 24, className = '' }: ArenaVectorIconProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const g = (name: string) => `mg_ar_${uid}_${name}`;
  const stroke = '#0E0E10';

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
        <radialGradient id={g('halo')} cx="50%" cy="50%" r="50%">
          <stop
            offset="0%"
            stopColor={
              arenaId === 'base'
                ? '#60A5FA'
                : arenaId === 'fog_desert'
                  ? '#FBBF24'
                  : arenaId === 'abyss'
                    ? '#818CF8'
                    : arenaId === 'colossal_island'
                      ? '#34D399'
                      : '#FB7185'
            }
            stopOpacity="0.65"
          />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle cx="32" cy="32" r="28" fill={`url(#${g('halo')})`} />

      {/* 1. base — Royaume des Cubes (Sapphire/Azure cubes) */}
      {arenaId === 'base' && (
        <g>
          {/* Back cube */}
          <g transform="translate(18,6)">
            <polygon points="14,0 28,8 14,16 0,8" fill="#BFDBFE" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
            <polygon points="0,8 14,16 14,30 0,22" fill="#3B82F6" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
            <polygon points="14,16 28,8 28,22 14,30" fill="#1D4ED8" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          </g>
          {/* Left cube */}
          <g transform="translate(6,24)">
            <polygon points="13,0 26,7.5 13,15 0,7.5" fill="#93C5FD" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
            <polygon points="0,7.5 13,15 13,29 0,21.5" fill="#2563EB" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
            <polygon points="13,15 26,7.5 26,21.5 13,29" fill="#1E3A8A" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          </g>
          {/* Right hero cube */}
          <g transform="translate(32,26)">
            <polygon points="13,0 26,7.5 13,15 0,7.5" fill="#E0F2FE" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
            <polygon points="0,7.5 13,15 13,29 0,21.5" fill="#38BDF8" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
            <polygon points="13,15 26,7.5 26,21.5 13,29" fill="#0369A1" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          </g>
        </g>
      )}

      {/* 2. fog_desert — Cité des Tétraèdres (Golden amber pyramids) */}
      {arenaId === 'fog_desert' && (
        <g>
          <polygon points="19,20 33,48 5,48" fill="#F59E0B" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          <polygon points="19,20 33,48 19,48" fill="#B45309" />
          <polygon points="46,24 59,49 33,49" fill="#FBBF24" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          <polygon points="46,24 59,49 46,49" fill="#92400E" />
          <polygon points="32,7 51,52 13,52" fill="#FEF08A" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="32,7 51,52 32,52" fill="#D97706" />
          <polygon points="32,7 22,30 32,52" fill="#FFFFFF" opacity="0.45" />
        </g>
      )}

      {/* 3. abyss — Abysse des Tores (Indigo/violet glowing torus rings) */}
      {arenaId === 'abyss' && (
        <g>
          <ellipse cx="32" cy="34" rx="24" ry="15" fill="#312E81" stroke={stroke} strokeWidth="2.6" />
          <ellipse cx="32" cy="34" rx="18" ry="10.5" fill="#6366F1" stroke="#C4B5FD" strokeWidth="2.2" />
          <ellipse cx="32" cy="34" rx="10.5" ry="5.5" fill="#09090B" stroke={stroke} strokeWidth="2.2" />
          <ellipse cx="32" cy="24" rx="18" ry="10" transform="rotate(-18 32 24)" fill="none" stroke="#A78BFA" strokeWidth="4.5" />
          <ellipse cx="32" cy="24" rx="18" ry="10" transform="rotate(-18 32 24)" fill="none" stroke="#E0E7FF" strokeWidth="1.6" />
        </g>
      )}

      {/* 4. colossal_island — Citadelle des Octaèdres (Emerald floating citadel) */}
      {arenaId === 'colossal_island' && (
        <g>
          {/* Floating side crystals */}
          <polygon points="11,22 18,32 11,42 4,32" fill="#34D399" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="53,22 60,32 53,42 46,32" fill="#10B981" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          {/* Hero central octahedron */}
          <polygon points="32,5 50,32 32,59 14,32" fill="#10B981" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="32,5 50,32 32,32" fill="#A7F3D0" />
          <polygon points="32,32 50,32 32,59" fill="#047857" />
          <polygon points="32,5 14,32 32,32" fill="#6EE7B7" />
          <polygon points="32,32 14,32 32,59" fill="#065F46" />
          <circle cx="32" cy="32" r="4" fill="#FFFFFF" opacity="0.88" />
        </g>
      )}

      {/* 5. columns_zone — Les Pylônes (Crimson/rose monumental pylons) */}
      {arenaId === 'columns_zone' && (
        <g>
          {/* Left pylon */}
          <polygon points="10,20 20,16 20,54 10,50" fill="#FB7185" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          <polygon points="20,16 27,20 27,50 20,54" fill="#9F1239" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          {/* Right pylon */}
          <polygon points="37,20 47,16 47,54 37,50" fill="#F43F5E" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          <polygon points="47,16 54,20 54,50 47,54" fill="#881337" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          {/* Center tall pylon */}
          <polygon points="23,11 32,6 32,56 23,51" fill="#FECDD3" stroke={stroke} strokeWidth="2.4" strokeLinejoin="round" />
          <polygon points="32,6 41,11 41,51 32,56" fill="#E11D48" stroke={stroke} strokeWidth="2.4" strokeLinejoin="round" />
          <circle cx="32" cy="14" r="3.4" fill="#FFFFFF" />
        </g>
      )}
    </svg>
  );
}
