import { useId } from 'react';
import type { AbilityId } from '../../game/types';

export interface AbilityVectorIconProps {
  id: AbilityId;
  size?: number;
  tone?: 'dark' | 'light';
  isAwakened?: boolean;
  detailed?: boolean;
  className?: string;
}

/**
 * Unified, vibrant 3D faceted isometric SVG icons for all 25 weapons and 15 passives.
 * Palette and silhouettes strictly mirror each object's real in-game 3D geometry/shaders.
 * Uses React useId() so gradient/filter IDs never collide across simultaneous DOM instances.
 */
export function AbilityVectorIcon({
  id,
  size = 24,
  tone = 'dark',
  isAwakened = false,
  detailed = false,
  className = '',
}: AbilityVectorIconProps) {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '');
  const g = (name: string) => `mg_${uid}_${name}`;

  const stroke = tone === 'light' ? '#09090B' : '#0E0E10';
  const rim = tone === 'light' ? 'rgba(255,255,255,0.65)' : 'rgba(14,14,16,0.22)';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`inline-block shrink-0 select-none pointer-events-none ${className}`}
      style={{
        width: size,
        height: size,
        filter:
          tone === 'light'
            ? 'drop-shadow(0 0 1.4px rgba(255,255,255,0.85))'
            : undefined,
      }}
      aria-hidden="true"
    >
      <defs>
        <filter id={g('glow')} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1.4" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id={g('soft')} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="0.8" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient id={g('bgPlate')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={tone === 'light' ? '#F8FAFC' : '#1E222B'} />
          <stop offset="100%" stopColor={tone === 'light' ? '#E2E8F0' : '#0F1117'} />
        </linearGradient>
        <linearGradient id={g('cyan')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="38%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <linearGradient id={g('cyanDeep')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#0C4A6E" />
        </linearGradient>
        <linearGradient id={g('gold')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="42%" stopColor="#EAB308" />
          <stop offset="100%" stopColor="#A16207" />
        </linearGradient>
        <linearGradient id={g('orange')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FED7AA" />
          <stop offset="45%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#C2410C" />
        </linearGradient>
        <linearGradient id={g('crimson')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FECDD3" />
          <stop offset="42%" stopColor="#E11D48" />
          <stop offset="100%" stopColor="#881337" />
        </linearGradient>
        <linearGradient id={g('violet')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F3E8FF" />
          <stop offset="42%" stopColor="#9333EA" />
          <stop offset="100%" stopColor="#4C1D95" />
        </linearGradient>
        <linearGradient id={g('indigo')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#C7D2FE" />
          <stop offset="45%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#1E1B4B" />
        </linearGradient>
        <linearGradient id={g('magenta')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FCE7F3" />
          <stop offset="44%" stopColor="#DB2777" />
          <stop offset="100%" stopColor="#701A75" />
        </linearGradient>
        <linearGradient id={g('emerald')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#D1FAE5" />
          <stop offset="42%" stopColor="#059669" />
          <stop offset="100%" stopColor="#064E3B" />
        </linearGradient>
        <linearGradient id={g('steel')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F1F5F9" />
          <stop offset="46%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
        <linearGradient id={g('darkSlate')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#64748B" />
          <stop offset="50%" stopColor="#334155" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id={g('prism')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#E11D48" />
          <stop offset="28%" stopColor="#EAB308" />
          <stop offset="55%" stopColor="#14B8A6" />
          <stop offset="80%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#9333EA" />
        </linearGradient>
        <linearGradient id={g('laserBeam')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="35%" stopColor="#FDA4AF" />
          <stop offset="100%" stopColor="#E11D48" />
        </linearGradient>
        <radialGradient id={g('haloCyan')} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#67E8F9" stopOpacity="0.58" />
          <stop offset="55%" stopColor="#06B6D4" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#06B6D4" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={g('haloGold')} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.62" />
          <stop offset="55%" stopColor="#D97706" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#D97706" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={g('haloRose')} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FECDD3" stopOpacity="0.62" />
          <stop offset="55%" stopColor="#E11D48" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#E11D48" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={g('haloViolet')} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#E9D5FF" stopOpacity="0.62" />
          <stop offset="52%" stopColor="#9333EA" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#6B21A8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={g('haloEmerald')} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#A7F3D0" stopOpacity="0.58" />
          <stop offset="55%" stopColor="#059669" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#065F46" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Architectural chamfered drafting badge backing (unifies all 40 icons into MG's brutalist DA) */}
      <g>
        <polygon
          points="8,2 56,2 62,8 62,56 56,62 8,62 2,56 2,8"
          fill={`url(#${g('bgPlate')})`}
          fillOpacity={detailed ? 0.94 : tone === 'light' ? 0.2 : 0.78}
          stroke={isAwakened ? '#D97706' : detailed ? '#0E0E10' : tone === 'light' ? '#0E0E10' : '#3F4452'}
          strokeWidth={isAwakened ? '2.2' : detailed ? '1.6' : '1.3'}
          strokeOpacity={detailed || isAwakened ? 0.94 : 0.52}
        />
        {/* Crisp blueprint registration ticks in corners */}
        <path
          d="M5 12 V5 H12 M52 5 H59 V12 M59 52 V59 H52 M12 59 H5 V52"
          stroke={isAwakened ? '#FACC15' : tone === 'light' ? '#0E0E10' : '#94A3B8'}
          strokeWidth="1.2"
          strokeOpacity={isAwakened ? 0.85 : detailed ? 0.55 : 0.32}
          fill="none"
        />
        {/* Faint orthogonal drafting crosshair on detailed cards */}
        {detailed && (
          <g opacity={isAwakened ? 0.38 : 0.18}>
            <line x1="32" y1="7" x2="32" y2="57" stroke={isAwakened ? '#FACC15' : '#94A3B8'} strokeWidth="0.9" strokeDasharray="3 4" />
            <line x1="7" y1="32" x2="57" y2="32" stroke={isAwakened ? '#FACC15' : '#94A3B8'} strokeWidth="0.9" strokeDasharray="3 4" />
          </g>
        )}
      </g>

      {/* Subtle architectural drafting ring on large cards */}
      {detailed && (
        <g opacity={isAwakened ? 0.92 : 0.45}>
          <circle
            cx="32"
            cy="32"
            r="25.5"
            stroke={isAwakened ? '#F59E0B' : rim}
            strokeWidth={isAwakened ? '1.6' : '1.0'}
            strokeDasharray={isAwakened ? '5 3' : '3 4'}
          />
          {isAwakened && (
            <polygon
              points="32,4 60,32 32,60 4,32"
              stroke="#FACC15"
              strokeWidth="1.2"
              strokeOpacity="0.6"
              fill="none"
            />
          )}
        </g>
      )}

      {/* Subtle golden glow aura when weapon is awakened */}
      {isAwakened && <circle cx="32" cy="32" r="22" fill={`url(#${g('haloGold')})`} opacity="0.52" />}

      {/* ============================================================
          25 WEAPONS
         ============================================================ */}

      {/* 1. LANCE — Diagonal volley of 3 faceted cyan-ice spears with speed trails */}
      {id === 'lance' && (
        <g>
          <circle cx="36" cy="28" r="22" fill={`url(#${g('haloCyan')})`} />
          {/* Speed trails */}
          <path d="M5 45 L24 26" stroke="#38BDF8" strokeWidth="3.2" strokeLinecap="round" opacity="0.55" />
          <path d="M18 59 L38 39" stroke="#22D3EE" strokeWidth="3.2" strokeLinecap="round" opacity="0.55" />
          <path d="M8 56 L30 34" stroke="#E0F2FE" strokeWidth="4.6" strokeLinecap="round" opacity="0.72" />
          {/* Upper secondary spear */}
          <g>
            <polygon points="44,8 25,27 21,23" fill="#E0F2FE" stroke={stroke} strokeWidth="2.1" strokeLinejoin="round" />
            <polygon points="44,8 29,31 25,27" fill="#0284C7" stroke={stroke} strokeWidth="2.1" strokeLinejoin="round" />
          </g>
          {/* Lower secondary spear */}
          <g>
            <polygon points="56,22 37,41 33,37" fill="#BAE6FD" stroke={stroke} strokeWidth="2.1" strokeLinejoin="round" />
            <polygon points="56,22 41,45 37,41" fill="#0369A1" stroke={stroke} strokeWidth="2.1" strokeLinejoin="round" />
          </g>
          {/* Primary center faceted spear */}
          <g filter={`url(#${g('soft')})`}>
            <polygon points="58,6 28,36 19,27" fill={`url(#${g('cyan')})`} stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
            <polygon points="58,6 37,45 28,36" fill={`url(#${g('cyanDeep')})`} stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
            <polygon points="58,6 30,34 25,29" fill="#FFFFFF" opacity="0.72" />
            <path d="M12 52 L28 36" stroke="#F8FAFC" strokeWidth="3" strokeLinecap="round" />
            <circle cx="57" cy="7" r="2.6" fill="#FFFFFF" />
          </g>
        </g>
      )}

      {/* 2. CUBE_VOLLEY — Fan of 3D isometric glowing amber/orange mini-cubes with trails */}
      {id === 'cube_volley' && (
        <g>
          <circle cx="34" cy="30" r="23" fill={`url(#${g('haloGold')})`} />
          {/* Motion fan streaks */}
          <path d="M8 54 L22 34" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" opacity="0.65" />
          <path d="M12 56 L32 30" stroke="#FDE047" strokeWidth="3.5" strokeLinecap="round" opacity="0.75" />
          <path d="M16 58 L44 38" stroke="#FB923C" strokeWidth="3" strokeLinecap="round" opacity="0.65" />
          {/* Top-left mini cube */}
          <g transform="translate(13,12)">
            <polygon points="10,0 20,5.5 10,11 0,5.5" fill="#FEF08A" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
            <polygon points="0,5.5 10,11 10,21 0,15.5" fill="#F59E0B" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
            <polygon points="10,11 20,5.5 20,15.5 10,21" fill="#C2410C" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          </g>
          {/* Bottom-right mini cube */}
          <g transform="translate(38,28)">
            <polygon points="9,0 18,5 9,10 0,5" fill="#FDE68A" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
            <polygon points="0,5 9,10 9,19 0,14" fill="#FB923C" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
            <polygon points="9,10 18,5 18,14 9,19" fill="#9A3412" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          </g>
          {/* Lead hero mini cube */}
          <g transform="translate(27,6)" filter={`url(#${g('soft')})`}>
            <polygon points="12,0 24,6.8 12,13.6 0,6.8" fill="#FFFFFF" stroke={stroke} strokeWidth="2.3" strokeLinejoin="round" />
            <polygon points="12,1.6 21,6.8 12,11.8 3,6.8" fill="#FEF08A" />
            <polygon points="0,6.8 12,13.6 12,26 0,19.2" fill={`url(#${g('gold')})`} stroke={stroke} strokeWidth="2.3" strokeLinejoin="round" />
            <polygon points="12,13.6 24,6.8 24,19.2 12,26" fill={`url(#${g('orange')})`} stroke={stroke} strokeWidth="2.3" strokeLinejoin="round" />
          </g>
        </g>
      )}

      {/* 3. LASER — Prism emitter refracting incandescent white/rose-neon + cyan dispersion beam */}
      {id === 'laser' && (
        <g>
          <circle cx="24" cy="34" r="21" fill={`url(#${g('haloRose')})`} />
          {/* Dispersion fringes */}
          <polygon points="22,22 61,10 61,24 22,29" fill="#F43F5E" opacity="0.82" filter={`url(#${g('soft')})`} />
          <polygon points="22,35 61,32 61,44 22,40" fill="#22D3EE" opacity="0.72" />
          {/* Incandescent main beam */}
          <polygon points="22,27 61,19 61,32 22,37" fill={`url(#${g('laserBeam')})`} stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          <polygon points="23,30 61,23 61,28 23,34" fill="#FFFFFF" />
          {/* Faceted crystal prism emitter */}
          <polygon points="6,20 20,10 27,28 19,48 6,38" fill={`url(#${g('steel')})`} stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="6,20 20,10 17,30" fill="#E0F2FE" stroke={stroke} strokeWidth="1.9" strokeLinejoin="round" />
          <polygon points="20,10 27,28 17,30" fill="#67E8F9" stroke={stroke} strokeWidth="1.9" strokeLinejoin="round" />
          <polygon points="17,30 27,28 19,48" fill="#0284C7" stroke={stroke} strokeWidth="1.9" strokeLinejoin="round" />
          <circle cx="24" cy="31" r="4.8" fill="#FFFFFF" stroke="#F43F5E" strokeWidth="2" filter={`url(#${g('soft')})`} />
        </g>
      )}

      {/* 4. ORBIT — Real 3D faceted octahedra on luminous gold/copper & cyan rings + energy tether */}
      {id === 'orbit' && (
        <g>
          <circle cx="32" cy="32" r="24" fill={`url(#${g('haloCyan')})`} opacity="0.7" />
          {/* Back ring arc */}
          <ellipse cx="32" cy="32" rx="26" ry="11" transform="rotate(-28 32 32)" stroke="#06B6D4" strokeWidth="4.2" opacity="0.9" />
          <ellipse cx="32" cy="32" rx="26" ry="11" transform="rotate(28 32 32)" stroke="#F59E0B" strokeWidth="3.6" opacity="0.88" />
          {/* Laser tether connecting satellites */}
          <line x1="11" y1="42" x2="53" y2="20" stroke="#67E8F9" strokeWidth="2.8" strokeLinecap="round" filter={`url(#${g('soft')})`} />
          <line x1="11" y1="42" x2="53" y2="20" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" />
          {/* Central core octahedron */}
          <polygon points="32,20 42,32 32,44 22,32" fill={`url(#${g('gold')})`} stroke={stroke} strokeWidth="2.3" strokeLinejoin="round" />
          <polygon points="32,20 42,32 32,32" fill="#FEF9C3" opacity="0.85" />
          <polygon points="32,32 42,32 32,44" fill="#B45309" opacity="0.8" />
          {/* Top-right orbiting octahedron */}
          <g filter={`url(#${g('soft')})`}>
            <polygon points="52,9 60,19 52,29 44,19" fill={`url(#${g('cyan')})`} stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
            <polygon points="52,9 60,19 52,19" fill="#FFFFFF" opacity="0.75" />
            <polygon points="52,19 60,19 52,29" fill="#0369A1" opacity="0.85" />
          </g>
          {/* Bottom-left orbiting octahedron */}
          <g filter={`url(#${g('soft')})`}>
            <polygon points="12,35 20,45 12,55 4,45" fill={`url(#${g('gold')})`} stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
            <polygon points="12,35 20,45 12,45" fill="#FEF9C3" opacity="0.85" />
            <polygon points="12,45 20,45 12,55" fill="#9A3412" opacity="0.85" />
          </g>
        </g>
      )}

      {/* 5. FAMILIAR (Drones) — Swarm of 3 faceted polyhedral drones with glowing cores & targeting halo */}
      {id === 'familiar' && (
        <g>
          <circle cx="32" cy="30" r="24" fill={`url(#${g('haloCyan')})`} />
          {/* Targeting halo */}
          <circle cx="32" cy="32" r="22" stroke="#38BDF8" strokeWidth="1.6" strokeDasharray="4 4" opacity="0.8" />
          {/* Laser aim ray */}
          <line x1="36" y1="22" x2="58" y2="10" stroke="#22D3EE" strokeWidth="2.4" filter={`url(#${g('soft')})`} />
          <circle cx="57" cy="10.5" r="3" fill="#FFFFFF" stroke="#0284C7" strokeWidth="1.5" />
          {/* Left mini drone */}
          <g transform="translate(4,24)">
            <polygon points="10,0 18,10 10,20 2,10" fill={`url(#${g('indigo')})`} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
            <polygon points="10,0 18,10 10,10" fill="#C7D2FE" />
            <circle cx="10" cy="10" r="2.8" fill="#38BDF8" stroke={stroke} strokeWidth="1.2" />
          </g>
          {/* Bottom-right mini drone */}
          <g transform="translate(36,38)">
            <polygon points="9,0 17,9 9,18 1,9" fill={`url(#${g('cyan')})`} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
            <polygon points="9,0 17,9 9,9" fill="#E0F2FE" />
            <circle cx="9" cy="9" r="2.6" fill="#FDE047" stroke={stroke} strokeWidth="1.2" />
          </g>
          {/* Hero central drone */}
          <g transform="translate(18,7)" filter={`url(#${g('soft')})`}>
            <polygon points="15,0 28,15 15,30 2,15" fill={`url(#${g('cyan')})`} stroke={stroke} strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="15,0 28,15 15,15" fill="#FFFFFF" opacity="0.8" />
            <polygon points="15,15 28,15 15,30" fill="#3730A3" opacity="0.88" />
            <polygon points="15,9 21,15 15,21 9,15" fill="#0F172A" />
            <circle cx="15" cy="15" r="3.8" fill="#67E8F9" />
            <circle cx="15" cy="15" r="1.8" fill="#FFFFFF" />
          </g>
        </g>
      )}

      {/* 6. DISC (Chakram) — Faceted spinning razor chakram star in glowing cyan/azure + energy arcs */}
      {id === 'disc' && (
        <g>
          <circle cx="32" cy="32" r="25" fill={`url(#${g('haloCyan')})`} />
          {/* Motion arcs */}
          <path d="M9 17 A26 26 0 0 1 46 8" stroke="#22D3EE" strokeWidth="4" strokeLinecap="round" opacity="0.85" />
          <path d="M55 47 A26 26 0 0 1 18 56" stroke="#38BDF8" strokeWidth="4" strokeLinecap="round" opacity="0.75" />
          {/* 8-blade beveled geometric chakram */}
          <g filter={`url(#${g('soft')})`}>
            <polygon
              points="32,4 40,18 56,14 46,29 60,32 46,40 50,56 35,46 32,60 24,46 8,50 18,35 4,32 18,24 14,8 29,18"
              fill={`url(#${g('cyan')})`}
              stroke={stroke}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <polygon
              points="32,4 40,18 32,32 14,8 29,18"
              fill="#E0F2FE"
              opacity="0.72"
            />
            <polygon
              points="60,32 46,40 32,32 50,56 35,46"
              fill="#0369A1"
              opacity="0.65"
            />
            <polygon points="32,20 44,32 32,44 20,32" fill="#0F172A" stroke={stroke} strokeWidth="2.2" />
            <polygon points="32,24 40,32 32,40 24,32" fill="#67E8F9" />
            <circle cx="32" cy="32" r="4" fill="#FFFFFF" />
          </g>
        </g>
      )}

      {/* 7. ARC — Vivid cyan/violet lightning crackling between 2 luminous geometric nodes */}
      {id === 'arc' && (
        <g>
          <circle cx="32" cy="32" r="24" fill={`url(#${g('haloViolet')})`} opacity="0.75" />
          {/* Outer crackling halo bolt */}
          <path
            d="M14 50 L26 35 L22 29 L38 25 L35 33 L50 14"
            stroke="#38BDF8"
            strokeWidth="8"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.55"
            filter={`url(#${g('glow')})`}
          />
          {/* Secondary violet fork */}
          <path
            d="M16 48 L22 39 L31 41 L42 29 L48 16"
            stroke="#A855F7"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Primary incandescent lightning core */}
          <path
            d="M14 50 L26 35 L22 29 L38 25 L35 33 L50 14"
            stroke="#FFFFFF"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Spark ticks */}
          <path d="M29 19 L25 13 M38 39 L44 43" stroke="#67E8F9" strokeWidth="2.4" strokeLinecap="round" />
          {/* Source node (bottom-left) */}
          <polygon points="13,40 23,50 13,60 3,50" fill={`url(#${g('cyan')})`} stroke={stroke} strokeWidth="2.4" strokeLinejoin="round" />
          <circle cx="13" cy="50" r="3.2" fill="#FFFFFF" />
          {/* Target node (top-right) */}
          <polygon points="51,4 61,14 51,24 41,14" fill={`url(#${g('violet')})`} stroke={stroke} strokeWidth="2.4" strokeLinejoin="round" />
          <circle cx="51" cy="14" r="3.2" fill="#FFFFFF" />
        </g>
      )}

      {/* 8. QUAKE — Concentric seismic amber/orange shockwave around faceted tectonic core */}
      {id === 'quake' && (
        <g>
          <circle cx="32" cy="36" r="24" fill={`url(#${g('haloGold')})`} />
          <ellipse cx="32" cy="40" rx="27" ry="12" stroke="#EA580C" strokeWidth="3.6" fill="#F97316" fillOpacity="0.18" />
          <ellipse cx="32" cy="39" rx="19" ry="8.5" stroke="#FACC15" strokeWidth="3" fill="#FEF08A" fillOpacity="0.24" />
          {/* Seismic ground cracks */}
          <path d="M32 39 L12 31 M32 39 L52 33 M32 39 L20 53 M32 39 L46 52" stroke="#9A3412" strokeWidth="2.4" strokeLinecap="round" />
          {/* Central slamming geometric monolith */}
          <polygon points="32,8 46,24 32,39 18,24" fill={`url(#${g('orange')})`} stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="32,8 46,24 32,24" fill="#FEF08A" opacity="0.85" />
          <polygon points="32,24 46,24 32,39" fill="#9A3412" opacity="0.88" />
          <circle cx="32" cy="39" r="4" fill="#FFFFFF" stroke="#EA580C" strokeWidth="2" />
        </g>
      )}

      {/* 9. MORTAR — High-angle ballistic shell plunging into fiery impact crater */}
      {id === 'mortar' && (
        <g>
          <circle cx="34" cy="44" r="20" fill={`url(#${g('haloRose')})`} />
          {/* Impact telegraph target on ground */}
          <ellipse cx="32" cy="47" rx="23" ry="10" fill="#F43F5E" fillOpacity="0.26" stroke="#F43F5E" strokeWidth="2.6" />
          <ellipse cx="32" cy="47" rx="12" ry="5" fill="#FDE047" fillOpacity="0.7" stroke="#EA580C" strokeWidth="2" />
          {/* Parabolic fire trail */}
          <path d="M9 12 Q28 4 33 34" stroke="#F97316" strokeWidth="5.5" strokeLinecap="round" opacity="0.55" filter={`url(#${g('soft')})`} />
          <path d="M9 12 Q28 4 33 34" stroke="#FEF08A" strokeWidth="2.4" strokeDasharray="4 4" strokeLinecap="round" />
          {/* Descending faceted mortar shell */}
          <g transform="translate(23,21)">
            <polygon points="10,20 1,5 10,0 19,5" fill={`url(#${g('orange')})`} stroke={stroke} strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="10,20 10,0 19,5" fill="#BE123C" opacity="0.82" />
            <circle cx="10" cy="8" r="3" fill="#FEF08A" />
          </g>
        </g>
      )}

      {/* 10. PYLON — Dark faceted Tesla spire + glowing violet crystal crown + electric arc */}
      {id === 'pylon' && (
        <g>
          <circle cx="32" cy="18" r="18" fill={`url(#${g('haloViolet')})`} />
          {/* Base plinth */}
          <polygon points="12,53 32,45 52,53 32,60" fill="#1E293B" stroke={stroke} strokeWidth="2.4" strokeLinejoin="round" />
          {/* Stepped dark faceted tower */}
          <polygon points="20,51 26,23 32,27 32,56" fill={`url(#${g('darkSlate')})`} stroke={stroke} strokeWidth="2.3" strokeLinejoin="round" />
          <polygon points="44,51 38,23 32,27 32,56" fill="#0F172A" stroke={stroke} strokeWidth="2.3" strokeLinejoin="round" />
          {/* Tesla induction coil rings */}
          <ellipse cx="32" cy="41" rx="13" ry="4.5" stroke="#C084FC" strokeWidth="2.8" fill="none" />
          <ellipse cx="32" cy="31" rx="10" ry="3.5" stroke="#E879F9" strokeWidth="2.6" fill="none" />
          {/* Incandescent violet top crystal */}
          <g filter={`url(#${g('soft')})`}>
            <polygon points="32,4 42,16 32,26 22,16" fill={`url(#${g('violet')})`} stroke={stroke} strokeWidth="2.3" strokeLinejoin="round" />
            <polygon points="32,4 42,16 32,16" fill="#FFFFFF" opacity="0.82" />
            <circle cx="32" cy="15" r="3.4" fill="#FFFFFF" />
          </g>
          {/* Crackling arcs */}
          <path d="M19 17 L10 13 L14 23" stroke="#E879F9" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M45 17 L54 13 L50 23" stroke="#38BDF8" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}

      {/* 11. SCYTHE (Égide) — Luminous sweeping cyan crystal crescent blade + trail ghost */}
      {id === 'scythe' && (
        <g>
          <circle cx="32" cy="32" r="24" fill={`url(#${g('haloCyan')})`} />
          {/* Ghost trail sweep */}
          <path d="M12 46 A24 24 0 0 1 48 12" stroke="#22D3EE" strokeWidth="8" strokeLinecap="round" opacity="0.32" />
          {/* Faceted crystal crescent blade */}
          <g filter={`url(#${g('soft')})`}>
            <path
              d="M9 48 C10 22 28 7 56 8 C38 18 28 31 28 49 Z"
              fill={`url(#${g('cyan')})`}
              stroke={stroke}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <path d="M13 43 C15 24 30 12 50 11 C34 19 24 29 22 44 Z" fill="#E0F2FE" opacity="0.72" />
            <path d="M10 47 C12 24 29 9 55 8" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
          </g>
          {/* Pivot hilt */}
          <polygon points="10,43 24,50 15,59 6,52" fill={`url(#${g('darkSlate')})`} stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="15" cy="50" r="2.8" fill="#67E8F9" />
        </g>
      )}

      {/* 12. VORTEX — Obsidian black hole singularity + spiraling violet/magenta/cyan rings */}
      {id === 'vortex' && (
        <g>
          <circle cx="32" cy="32" r="26" fill={`url(#${g('haloViolet')})`} />
          <ellipse cx="32" cy="32" rx="27" ry="13" transform="rotate(-20 32 32)" stroke="#A855F7" strokeWidth="4.2" opacity="0.9" />
          <ellipse cx="32" cy="32" rx="21" ry="10" transform="rotate(-20 32 32)" stroke="#22D3EE" strokeWidth="3.2" opacity="0.88" />
          <path d="M12 22 C19 10 44 10 52 24" stroke="#E879F9" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M52 42 C45 54 20 54 12 40" stroke="#6366F1" strokeWidth="3.4" strokeLinecap="round" />
          {/* Event horizon */}
          <circle cx="32" cy="32" r="12.5" fill="#09090B" stroke="#E879F9" strokeWidth="2.6" />
          <circle cx="32" cy="32" r="9.5" fill="#020617" stroke="#67E8F9" strokeWidth="1.2" opacity="0.8" />
          <circle cx="28" cy="28" r="2.2" fill="#FFFFFF" opacity="0.65" />
        </g>
      )}

      {/* 13. WHIP — Horizontal S-curve magenta/amber cracking energy lash (distinct from scythe!) */}
      {id === 'whip' && (
        <g>
          <circle cx="32" cy="32" r="24" fill={`url(#${g('haloRose')})`} opacity="0.65" />
          {/* Soft motion ribbon */}
          <path
            d="M12 46 C18 22 28 50 38 26 C44 13 51 15 56 18"
            stroke="#EC4899"
            strokeWidth="9.5"
            strokeLinecap="round"
            opacity="0.34"
            filter={`url(#${g('glow')})`}
          />
          {/* Main S-lash energy body */}
          <path
            d="M12 46 C18 22 28 50 38 26 C44 13 51 15 56 18"
            stroke={`url(#${g('magenta')})`}
            strokeWidth="6.2"
            strokeLinecap="round"
          />
          <path
            d="M12 46 C18 22 28 50 38 26 C44 13 51 15 56 18"
            stroke="#FEF08A"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          {/* Crack starburst at whip tip */}
          <polygon points="56,18 62,12 57,16 59,8 54,15 48,12 52,18 48,24 54,21 58,26" fill="#FFFFFF" stroke="#F43F5E" strokeWidth="1.2" strokeLinejoin="round" />
          {/* Solid grip handle */}
          <rect x="4" y="43" width="12" height="7" rx="2" transform="rotate(-48 10 46.5)" fill="#1E293B" stroke={stroke} strokeWidth="2.2" />
          <circle cx="12" cy="46" r="2.4" fill="#FDE047" stroke={stroke} strokeWidth="1.2" />
        </g>
      )}

      {/* 14. TRAIL — Perspective receding prismatic ground fissure ribbon */}
      {id === 'trail' && (
        <g>
          <polygon points="6,56 30,8 40,8 58,56" fill="#0F172A" stroke={stroke} strokeWidth="2.6" strokeLinejoin="round" />
          <polygon points="12,56 31.5,11 38.5,11 52,56" fill={`url(#${g('prism')})`} filter={`url(#${g('soft')})`} />
          <polygon points="24,56 33,12 37,12 40,56" fill="#FFFFFF" opacity="0.88" />
          {/* Bright fracture chevrons */}
          <path d="M18 46 L35 38 L46 46" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
          <path d="M23 33 L35 28 L43 33" stroke="#FEF08A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}

      {/* 15. STAR_BOOMERANG — Unmistakable V-shaped crystalline boomerang with curved return path */}
      {id === 'star_boomerang' && (
        <g>
          <circle cx="32" cy="32" r="23" fill={`url(#${g('haloRose')})`} opacity="0.65" />
          {/* Curved return arc + arrowhead */}
          <path d="M12 48 A26 26 0 0 0 53 38" stroke="#FACC15" strokeWidth="3" strokeLinecap="round" strokeDasharray="5 4" fill="none" />
          <polygon points="10,44 13,53 19,46" fill="#FACC15" stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
          {/* Faceted V-boomerang */}
          <g filter={`url(#${g('soft')})`}>
            <path
              d="M12 16 L46 10 L54 19 L34 26 L44 50 L32 54 L20 26 Z"
              fill={`url(#${g('magenta')})`}
              stroke={stroke}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <polygon points="12,16 46,10 34,26 20,26" fill="#FEF08A" opacity="0.65" />
            <polygon points="20,26 34,26 44,50 32,54" fill="#831843" opacity="0.55" />
            <circle cx="27" cy="24" r="4" fill="#FFFFFF" stroke={stroke} strokeWidth="1.8" />
          </g>
        </g>
      )}

      {/* 16. TESSERACT_MINES — Armed polyhedral mine with glowing pulsing red/orange core & spikes */}
      {id === 'tesseract_mines' && (
        <g>
          <circle cx="32" cy="32" r="23" fill={`url(#${g('haloRose')})`} />
          {/* Arming spikes */}
          <polygon points="32,3 37,16 27,16" fill="#F97316" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          <polygon points="32,61 37,48 27,48" fill="#EF4444" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          <polygon points="3,32 16,27 16,37" fill="#F97316" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          <polygon points="61,32 48,27 48,37" fill="#EF4444" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          <polygon points="11,11 22,17 17,22" fill="#FACC15" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="53,11 47,22 42,17" fill="#FACC15" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="11,53 17,42 22,47" fill="#EF4444" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="53,53 42,47 47,42" fill="#EF4444" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          {/* Faceted dark armored casing */}
          <polygon points="32,14 48,23 48,41 32,50 16,41 16,23" fill={`url(#${g('darkSlate')})`} stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          {/* Glowing pulsing red/orange core */}
          <circle cx="32" cy="32" r="9.5" fill={`url(#${g('crimson')})`} stroke={stroke} strokeWidth="2.2" filter={`url(#${g('soft')})`} />
          <circle cx="32" cy="32" r="4.5" fill="#FEF08A" />
        </g>
      )}

      {/* 17. PENDULUM — Faceted silver/cyan diamond bob swinging along arc + crimson breach */}
      {id === 'pendulum' && (
        <g>
          <circle cx="38" cy="38" r="19" fill={`url(#${g('haloCyan')})`} />
          {/* Pivot & swing chain */}
          <circle cx="20" cy="8" r="4.2" fill="#1E293B" stroke={stroke} strokeWidth="2" />
          <path d="M12 40 A34 34 0 0 0 54 46" stroke="#F43F5E" strokeWidth="3.2" strokeLinecap="round" strokeDasharray="5 3" />
          <line x1="20" y1="12" x2="39" y2="30" stroke="#334155" strokeWidth="3.5" strokeLinecap="round" />
          {/* Faceted diamond bob */}
          <g filter={`url(#${g('soft')})`}>
            <polygon points="40,22 54,37 40,54 26,37" fill={`url(#${g('cyan')})`} stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
            <polygon points="40,22 54,37 40,37" fill="#FFFFFF" opacity="0.82" />
            <polygon points="40,37 54,37 40,54" fill="#0369A1" opacity="0.88" />
            <circle cx="40" cy="37" r="3.4" fill="#FEF08A" />
          </g>
        </g>
      )}

      {/* 18. DIAPASON — Twin cobalt/cyan geometric tuning prongs + harmonic soundwaves */}
      {id === 'diapason' && (
        <g>
          <circle cx="32" cy="24" r="22" fill={`url(#${g('haloCyan')})`} />
          {/* Acoustic harmonic waves */}
          <path d="M10 14 Q4 24 10 34" stroke="#22D3EE" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M54 14 Q60 24 54 34" stroke="#22D3EE" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M16 17 Q12 24 16 31" stroke="#38BDF8" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M48 17 Q52 24 48 31" stroke="#38BDF8" strokeWidth="2.6" strokeLinecap="round" />
          {/* Tuning fork */}
          <path
            d="M23 9 L23 32 C23 39 41 39 41 32 L41 9"
            stroke={`url(#${g('cyan')})`}
            strokeWidth="6.5"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M23 9 L23 32 C23 39 41 39 41 32 L41 9"
            stroke={stroke}
            strokeWidth="2.2"
            strokeLinecap="round"
            fill="none"
          />
          <rect x="28.5" y="36" width="7" height="20" rx="1.5" fill={`url(#${g('indigo')})`} stroke={stroke} strokeWidth="2.3" />
          <circle cx="32" cy="56" r="3.5" fill="#67E8F9" stroke={stroke} strokeWidth="2" />
        </g>
      )}

      {/* 19. GUILLOTINE — Architectural arch frame + descending glowing silver/crimson cleaver */}
      {id === 'guillotine' && (
        <g>
          <circle cx="32" cy="34" r="22" fill={`url(#${g('haloRose')})`} />
          {/* Arch frame */}
          <path d="M12 58 L12 10 L52 10 L52 58" stroke="#1E293B" strokeWidth="7" strokeLinejoin="miter" fill="none" />
          <path d="M12 58 L12 10 L52 10 L52 58" stroke={stroke} strokeWidth="2" strokeLinejoin="miter" fill="none" />
          {/* Cross beam & slash sparks */}
          <line x1="16" y1="53" x2="48" y2="53" stroke="#F43F5E" strokeWidth="3.5" filter={`url(#${g('soft')})`} />
          {/* Angled glowing cleaver blade */}
          <g filter={`url(#${g('soft')})`}>
            <polygon points="16,15 48,15 48,29 16,42" fill={`url(#${g('steel')})`} stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
            <polygon points="16,35 48,23 48,29 16,42" fill={`url(#${g('crimson')})`} />
            <line x1="16" y1="42" x2="48" y2="29" stroke="#FFFFFF" strokeWidth="2.2" />
          </g>
        </g>
      )}

      {/* 20. MINKOWSKI — Spacetime light-cone X diagram with twin mirrored echo cores */}
      {id === 'minkowski' && (
        <g>
          <circle cx="32" cy="32" r="24" fill={`url(#${g('haloViolet')})`} opacity="0.7" />
          {/* Upper & lower spacetime cones */}
          <polygon points="10,9 54,9 32,32" fill={`url(#${g('violet')})`} fillOpacity="0.85" stroke={stroke} strokeWidth="2.3" strokeLinejoin="round" />
          <polygon points="32,32 54,55 10,55" fill={`url(#${g('cyan')})`} fillOpacity="0.85" stroke={stroke} strokeWidth="2.3" strokeLinejoin="round" />
          {/* Light-cone X axis & gold present horizon */}
          <line x1="7" y1="32" x2="57" y2="32" stroke="#FACC15" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="32" y1="6" x2="32" y2="58" stroke="#FFFFFF" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.8" />
          {/* Mirrored origin diamond */}
          <polygon points="32,24 40,32 32,40 24,32" fill="#FFFFFF" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="32" cy="32" r="3" fill="#6366F1" />
        </g>
      )}

      {/* 21. PRISM_ARRAY — Upright faceted glass prism dispersing vivid Bifrost light rays */}
      {id === 'prism_array' && (
        <g>
          {/* Refracted Bifrost rays */}
          <polygon points="36,24 61,12 61,20 36,28" fill="#F43F5E" opacity="0.88" />
          <polygon points="36,28 61,22 61,30 36,32" fill="#FACC15" opacity="0.9" />
          <polygon points="36,32 61,32 61,40 36,36" fill="#22D3EE" opacity="0.9" />
          <polygon points="36,36 61,42 61,51 36,40" fill="#A855F7" opacity="0.88" />
          {/* Incoming white beam */}
          <line x1="3" y1="36" x2="21" y2="30" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" filter={`url(#${g('soft')})`} />
          <line x1="3" y1="36" x2="21" y2="30" stroke={stroke} strokeWidth="1.2" strokeLinecap="round" />
          {/* Upright crystal prism */}
          <polygon points="28,8 46,52 10,52" fill={`url(#${g('cyan')})`} fillOpacity="0.86" stroke={stroke} strokeWidth="2.6" strokeLinejoin="round" />
          <polygon points="28,8 28,52 10,52" fill="#FFFFFF" opacity="0.72" />
          <polygon points="28,8 46,52 28,52" fill="#38BDF8" opacity="0.6" />
        </g>
      )}

      {/* 22. HYPERFOLD (Focus 4D) — Nested 4D tesseract hypercube with gold struts & magenta heart */}
      {id === 'hyperfold' && (
        <g>
          <circle cx="32" cy="32" r="25" fill={`url(#${g('haloViolet')})`} opacity="0.75" />
          {/* Outer cube frame */}
          <rect x="9" y="9" width="46" height="46" fill="#312E81" fillOpacity="0.32" stroke="#FACC15" strokeWidth="3.2" strokeLinejoin="round" />
          <rect x="9" y="9" width="46" height="46" stroke={stroke} strokeWidth="1.4" fill="none" />
          {/* Corner perspective struts */}
          <line x1="9" y1="9" x2="21" y2="21" stroke="#FDE047" strokeWidth="2.6" />
          <line x1="55" y1="9" x2="43" y2="21" stroke="#FDE047" strokeWidth="2.6" />
          <line x1="9" y1="55" x2="21" y2="43" stroke="#FDE047" strokeWidth="2.6" />
          <line x1="55" y1="55" x2="43" y2="43" stroke="#FDE047" strokeWidth="2.6" />
          {/* Inner cube heart */}
          <g filter={`url(#${g('soft')})`}>
            <rect x="21" y="21" width="22" height="22" fill={`url(#${g('magenta')})`} stroke={stroke} strokeWidth="2.4" strokeLinejoin="round" />
            <circle cx="32" cy="32" r="5" fill="#FFFFFF" stroke="#A855F7" strokeWidth="1.8" />
          </g>
        </g>
      )}

      {/* 23. SOLAR_BEAM — Blazing vertical gold-white solar pillar & ground plasma ring */}
      {id === 'solar_beam' && (
        <g>
          <ellipse cx="32" cy="52" rx="25" ry="9" fill={`url(#${g('haloGold')})`} stroke="#F59E0B" strokeWidth="2.4" />
          {/* Outer amber plasma column */}
          <rect x="17" y="4" width="30" height="48" fill="#F59E0B" opacity="0.45" filter={`url(#${g('glow')})`} />
          <rect x="21" y="4" width="22" height="48" fill={`url(#${g('gold')})`} stroke={stroke} strokeWidth="2.2" />
          <rect x="27" y="4" width="10" height="48" fill="#FFFFFF" />
          {/* Burst flare */}
          <ellipse cx="32" cy="52" rx="14" ry="5" fill="#FFFFFF" />
          <path d="M10 18 L18 22 M54 18 L46 22 M12 36 L19 36 M52 36 L45 36" stroke="#FEF08A" strokeWidth="2.8" strokeLinecap="round" />
        </g>
      )}

      {/* 24. KALEIDEOD — 6-wing symmetrical iridescent fractal matrix */}
      {id === 'kaleideod' && (
        <g>
          <circle cx="32" cy="32" r="24" fill={`url(#${g('haloCyan')})`} opacity="0.6" />
          <polygon points="32,4 39,20 32,32 25,20" fill="#22D3EE" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="56,18 42,27 32,32 39,20" fill="#A855F7" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="56,46 39,44 32,32 42,27" fill="#F43F5E" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="32,60 25,44 32,32 39,44" fill="#FACC15" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="8,46 22,37 32,32 25,44" fill="#10B981" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="8,18 25,20 32,32 22,37" fill="#3B82F6" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <circle cx="32" cy="32" r="6.5" fill="#FFFFFF" stroke={stroke} strokeWidth="2.2" filter={`url(#${g('soft')})`} />
        </g>
      )}

      {/* 25. BARRIER_3D — 3 translucent iridescent crystal prisms erupting from ground fissures */}
      {id === 'barrier_3d' && (
        <g>
          <ellipse cx="32" cy="52" rx="26" ry="7" fill="#0F172A" opacity="0.78" />
          <ellipse cx="32" cy="52" rx="22" ry="4.5" stroke="#22D3EE" strokeWidth="2.2" fill="none" />
          {/* Left emerald/cyan crystal prism */}
          <g>
            <polygon points="15,18 24,25 22,52 9,48 8,28" fill={`url(#${g('emerald')})`} stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
            <polygon points="15,18 16,50 8,28" fill="#A7F3D0" opacity="0.72" />
          </g>
          {/* Right rose/violet crystal prism */}
          <g>
            <polygon points="49,17 56,28 54,48 41,52 40,25" fill={`url(#${g('magenta')})`} stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
            <polygon points="49,17 48,50 56,28" fill="#FCE7F3" opacity="0.65" />
          </g>
          {/* Center tall prismatic hero crystal */}
          <g filter={`url(#${g('soft')})`}>
            <polygon points="32,6 44,18 42,54 22,54 20,18" fill={`url(#${g('cyan')})`} stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
            <polygon points="32,6 32,54 20,18" fill="#FFFFFF" opacity="0.78" />
            <polygon points="32,6 44,18 32,34" fill="#67E8F9" opacity="0.82" />
            <polygon points="32,34 44,18 42,54" fill="#7C3AED" opacity="0.52" />
          </g>
        </g>
      )}

      {/* ============================================================
          15 PASSIVES (Semantic color coding)
         ============================================================ */}

      {/* Précision (Critiques) — Crisp crimson sniper crosshair reticle */}
      {id === 'passive_crit' && (
        <g>
          <circle cx="32" cy="32" r="24" fill={`url(#${g('haloRose')})`} opacity="0.65" />
          {/* Outer target ring */}
          <circle cx="32" cy="32" r="19" stroke="#EF4444" strokeWidth="3.6" fill="#7F1D1D" fillOpacity="0.18" />
          <circle cx="32" cy="32" r="19" stroke={stroke} strokeWidth="1.2" fill="none" />
          {/* 4 cardinal crosshair ticks */}
          <line x1="32" y1="4" x2="32" y2="18" stroke="#FFFFFF" strokeWidth="4.4" strokeLinecap="round" />
          <line x1="32" y1="4" x2="32" y2="18" stroke="#EF4444" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="32" y1="46" x2="32" y2="60" stroke="#FFFFFF" strokeWidth="4.4" strokeLinecap="round" />
          <line x1="32" y1="46" x2="32" y2="60" stroke="#EF4444" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="4" y1="32" x2="18" y2="32" stroke="#FFFFFF" strokeWidth="4.4" strokeLinecap="round" />
          <line x1="4" y1="32" x2="18" y2="32" stroke="#EF4444" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="46" y1="32" x2="60" y2="32" stroke="#FFFFFF" strokeWidth="4.4" strokeLinecap="round" />
          <line x1="46" y1="32" x2="60" y2="32" stroke="#EF4444" strokeWidth="2.4" strokeLinecap="round" />
          {/* Locked center diamond */}
          <polygon points="32,23 41,32 32,41 23,32" fill={`url(#${g('crimson')})`} stroke={stroke} strokeWidth="2" filter={`url(#${g('soft')})`} />
          <circle cx="32" cy="32" r="3" fill="#FEF08A" />
        </g>
      )}

      {/* Force (Dégâts) — Blazing red-orange faceted impact burst */}
      {id === 'passive_damage' && (
        <g>
          <circle cx="32" cy="32" r="24" fill={`url(#${g('haloGold')})`} />
          <g filter={`url(#${g('soft')})`}>
            <polygon
              points="32,5 41,17 56,14 48,29 59,41 43,44 38,59 27,47 12,53 16,37 5,27 20,21 21,7"
              fill={`url(#${g('orange')})`}
              stroke={stroke}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <polygon points="32,16 42,27 37,43 22,38 21,23" fill="#FEF08A" stroke="#DC2626" strokeWidth="2" />
            <circle cx="32" cy="31" r="4" fill="#FFFFFF" />
          </g>
        </g>
      )}

      {/* Cadence (Vitesse d'attaque) — Dynamic amber/gold gear + circular arrows */}
      {id === 'passive_reload' && (
        <g>
          <circle cx="32" cy="32" r="23" fill={`url(#${g('haloGold')})`} />
          <path d="M12 22 A22 22 0 0 1 51 19" stroke="#FACC15" strokeWidth="4.2" strokeLinecap="round" fill="none" />
          <polygon points="55,14 53,26 44,21" fill="#FACC15" stroke={stroke} strokeWidth="2" />
          <path d="M52 42 A22 22 0 0 1 13 45" stroke="#F59E0B" strokeWidth="4.2" strokeLinecap="round" fill="none" />
          <polygon points="9,50 11,38 20,43" fill="#F59E0B" stroke={stroke} strokeWidth="2" />
          <polygon
            points="32,17 39,21 44,28 43,36 37,43 27,43 21,36 20,28 25,21"
            fill={`url(#${g('gold')})`}
            stroke={stroke}
            strokeWidth="2.3"
          />
          <circle cx="32" cy="31" r="5.5" fill="#0F172A" />
          <circle cx="32" cy="31" r="2.6" fill="#FEF9C3" />
        </g>
      )}

      {/* Coque (PV max & Régénération) — Luminous emerald hexagonal shield + cross */}
      {id === 'passive_hull' && (
        <g>
          <circle cx="32" cy="32" r="24" fill={`url(#${g('haloEmerald')})`} />
          <polygon points="32,5 54,17 54,42 32,59 10,42 10,17" fill={`url(#${g('emerald')})`} stroke={stroke} strokeWidth="2.6" strokeLinejoin="round" />
          <polygon points="32,5 54,17 32,32 10,17" fill="#A7F3D0" opacity="0.45" />
          <path d="M27 20 H37 V27 H44 V37 H37 V44 H27 V37 H20 V27 H27 Z" fill="#FFFFFF" stroke="#065F46" strokeWidth="2" filter={`url(#${g('soft')})`} />
        </g>
      )}

      {/* Siphon (Vol de vie & Aimant) — Emerald + magenta/cyan vortex magnet pulling shards */}
      {id === 'passive_vampirism' && (
        <g>
          <circle cx="32" cy="32" r="24" fill={`url(#${g('haloEmerald')})`} />
          {/* Horseshoe energy magnet */}
          <path d="M16 18 V34 C16 47 48 47 48 34 V18" stroke="#10B981" strokeWidth="10" strokeLinecap="butt" fill="none" />
          <path d="M16 18 V34 C16 47 48 47 48 34 V18" stroke={stroke} strokeWidth="2.2" fill="none" />
          {/* Glowing poles */}
          <rect x="11" y="10" width="10" height="10" fill="#EC4899" stroke={stroke} strokeWidth="2.2" />
          <rect x="43" y="10" width="10" height="10" fill="#22D3EE" stroke={stroke} strokeWidth="2.2" />
          {/* Pulled luminous shards */}
          <polygon points="32,8 36,15 32,22 28,15" fill="#FEF08A" stroke={stroke} strokeWidth="1.6" />
          <circle cx="24" cy="24" r="3" fill="#EC4899" />
          <circle cx="40" cy="24" r="3" fill="#22D3EE" />
        </g>
      )}

      {/* Amplitude (Taille & Zone) — Expanding turquoise/indigo prism with 4 outward arrows */}
      {id === 'passive_area' && (
        <g>
          <circle cx="32" cy="32" r="24" fill={`url(#${g('haloCyan')})`} />
          <polygon points="32,19 45,32 32,45 19,32" fill={`url(#${g('indigo')})`} stroke={stroke} strokeWidth="2.3" strokeLinejoin="round" />
          <polygon points="32,23 41,32 32,41 23,32" fill="#67E8F9" />
          {/* 4 outward arrows */}
          <polygon points="32,4 40,14 35,14 35,19 29,19 29,14 24,14" fill="#22D3EE" stroke={stroke} strokeWidth="1.9" strokeLinejoin="round" />
          <polygon points="32,60 40,50 35,50 35,45 29,45 29,50 24,50" fill="#22D3EE" stroke={stroke} strokeWidth="1.9" strokeLinejoin="round" />
          <polygon points="4,32 14,24 14,29 19,29 19,35 14,35 14,40" fill="#818CF8" stroke={stroke} strokeWidth="1.9" strokeLinejoin="round" />
          <polygon points="60,32 50,24 50,29 45,29 45,35 50,35 50,40" fill="#818CF8" stroke={stroke} strokeWidth="1.9" strokeLinejoin="round" />
        </g>
      )}

      {/* Warp (Vitesse & Accélération) — Electric blue/neon violet chevrons + distortion trail */}
      {id === 'passive_warp_acceleration' && (
        <g>
          <circle cx="32" cy="32" r="24" fill={`url(#${g('haloViolet')})`} />
          <path d="M8 14 L25 32 L8 50" stroke="#A855F7" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" opacity="0.78" />
          <path d="M8 14 L25 32 L8 50" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" opacity="0.65" />
          <path d="M21 12 L40 32 L21 52" stroke="#3B82F6" strokeWidth="7.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M21 12 L40 32 L21 52" stroke={stroke} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M36 12 L56 32 L36 52" stroke="#22D3EE" strokeWidth="7.5" strokeLinecap="round" strokeLinejoin="round" filter={`url(#${g('soft')})`} />
          <path d="M36 12 L56 32 L36 52" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}

      {/* Blindage (Réduction de dégâts & Onde) — Layered steel chevron armor plate + ricochet spark */}
      {id === 'passive_reactive_armor' && (
        <g>
          <circle cx="32" cy="32" r="24" fill={`url(#${g('haloCyan')})`} opacity="0.45" />
          {/* Heavy chamfered armor plate */}
          <polygon points="10,12 54,12 56,34 32,56 8,34" fill={`url(#${g('steel')})`} stroke={stroke} strokeWidth="2.6" strokeLinejoin="round" />
          <polygon points="14,16 50,16 51,32 32,49 13,32" fill="#334155" stroke="#94A3B8" strokeWidth="1.5" strokeLinejoin="round" />
          {/* Reinforced V-plate */}
          <polygon points="18,22 32,30 46,22 44,32 32,42 20,32" fill="#64748B" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
          {/* Deflected amber ricochet spark */}
          <path d="M56 8 L44 20 L58 24" stroke="#FACC15" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" filter={`url(#${g('soft')})`} />
          <circle cx="44" cy="20" r="3.4" fill="#FFFFFF" stroke="#F59E0B" strokeWidth="1.4" />
        </g>
      )}

      {/* Bouclier (Bouclier rechargeable) — Luminous cyan energy dome + recharging lightning bolt */}
      {id === 'passive_thorns' && (
        <g>
          <circle cx="32" cy="32" r="25" fill={`url(#${g('haloCyan')})`} />
          {/* Energy dome arc */}
          <path
            d="M8 44 A24 24 0 0 1 56 44 Z"
            fill="#22D3EE"
            fillOpacity="0.38"
            stroke="#67E8F9"
            strokeWidth="3"
            filter={`url(#${g('soft')})`}
          />
          <path d="M8 44 A24 24 0 0 1 56 44 Z" stroke={stroke} strokeWidth="2.2" fill="none" />
          {/* Base ground emitter bar */}
          <rect x="6" y="44" width="52" height="7" rx="2" fill="#0F172A" stroke={stroke} strokeWidth="2.2" />
          <line x1="12" y1="47.5" x2="52" y2="47.5" stroke="#67E8F9" strokeWidth="2" strokeLinecap="round" />
          {/* Recharging energy bolt */}
          <polygon
            points="35,19 25,33 32,33 29,43 40,28 33,28"
            fill="#FEF08A"
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </g>
      )}

      {/* Esquive 4D — Phase-shifted cyan + gold tesseract with double ghost afterimage */}
      {id === 'passive_dimensional_dodge' && (
        <g>
          {/* Afterimage ghost */}
          <rect x="8" y="16" width="26" height="26" fill="#22D3EE" fillOpacity="0.24" stroke="#22D3EE" strokeWidth="2.2" strokeDasharray="4 3" />
          {/* Primary gold/cyan tesseract */}
          <rect x="26" y="18" width="28" height="28" fill={`url(#${g('gold')})`} fillOpacity="0.72" stroke={stroke} strokeWidth="2.4" />
          <rect x="33" y="25" width="14" height="14" fill="#E0F2FE" stroke={stroke} strokeWidth="2" />
          <line x1="26" y1="18" x2="33" y2="25" stroke={stroke} strokeWidth="2" />
          <line x1="54" y1="18" x2="47" y2="25" stroke={stroke} strokeWidth="2" />
          <line x1="26" y1="46" x2="33" y2="39" stroke={stroke} strokeWidth="2" />
          <line x1="54" y1="46" x2="47" y2="39" stroke={stroke} strokeWidth="2" />
        </g>
      )}

      {/* Écho — Triple stepped reverberating wave bars radiating from origin */}
      {id === 'passive_echo' && (
        <g>
          <circle cx="32" cy="32" r="24" fill={`url(#${g('haloViolet')})`} opacity="0.6" />
          {/* Fading trailing echoes */}
          <rect x="6" y="16" width="12" height="32" rx="3" fill="#22D3EE" fillOpacity="0.35" stroke="#22D3EE" strokeWidth="2" />
          <rect x="24" y="12" width="13" height="40" rx="3" fill="#818CF8" fillOpacity="0.65" stroke={stroke} strokeWidth="2.2" />
          <rect x="43" y="8" width="14" height="48" rx="3" fill={`url(#${g('violet')})`} stroke={stroke} strokeWidth="2.5" filter={`url(#${g('soft')})`} />
          <line x1="50" y1="16" x2="50" y2="48" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
        </g>
      )}

      {/* Extension (PV ×1.15) — Reinforced emerald/ruby twin cubic growth core */}
      {id === 'passive_extension' && (
        <g>
          <circle cx="32" cy="32" r="24" fill={`url(#${g('haloEmerald')})`} />
          <rect x="10" y="10" width="44" height="44" rx="4" fill="#065F46" fillOpacity="0.3" stroke="#10B981" strokeWidth="3" strokeDasharray="6 4" />
          <polygon points="32,12 49,22 32,32 15,22" fill="#A7F3D0" stroke={stroke} strokeWidth="2.3" strokeLinejoin="round" />
          <polygon points="15,22 32,32 32,52 15,42" fill="#10B981" stroke={stroke} strokeWidth="2.3" strokeLinejoin="round" />
          <polygon points="32,32 49,22 49,42 32,52" fill="#047857" stroke={stroke} strokeWidth="2.3" strokeLinejoin="round" />
          <path d="M32 19 V29 M27 24 H37" stroke="#065F46" strokeWidth="2.6" strokeLinecap="round" />
        </g>
      )}

      {/* Vide Spectral — Dashed phasing ghost sphere slipping straight through a solid wall */}
      {id === 'passive_spectral_void' && (
        <g>
          <circle cx="36" cy="32" r="22" fill={`url(#${g('haloCyan')})`} opacity="0.55" />
          {/* Solid obstacle pillar being phased through */}
          <rect x="27" y="6" width="10" height="52" rx="1.5" fill="#1E293B" stroke={stroke} strokeWidth="2.3" />
          <line x1="32" y1="10" x2="32" y2="54" stroke="#64748B" strokeWidth="1.5" strokeDasharray="4 4" />
          {/* Ghost phasing motion arrow & translucent orb */}
          <circle cx="32" cy="32" r="14" fill="#6366F1" fillOpacity="0.52" stroke="#67E8F9" strokeWidth="3" strokeDasharray="5 3" filter={`url(#${g('soft')})`} />
          <path d="M6 32 H48" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
          <polygon points="56,32 44,24 44,40" fill="#67E8F9" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </g>
      )}

      {/* Renaissance — Golden/emerald rising octahedron inside luminous infinity halo */}
      {id === 'passive_renaissance' && (
        <g>
          <circle cx="32" cy="32" r="25" fill={`url(#${g('haloGold')})`} />
          <path
            d="M14 40 C8 40 8 28 18 28 C26 28 38 40 46 40 C56 40 56 28 50 28 C42 28 30 40 14 40"
            stroke="#10B981"
            strokeWidth="3.5"
            fill="none"
            opacity="0.88"
          />
          <g filter={`url(#${g('soft')})`}>
            <polygon points="32,7 44,24 32,42 20,24" fill={`url(#${g('gold')})`} stroke={stroke} strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="32,7 44,24 32,24" fill="#FFFFFF" opacity="0.82" />
            <circle cx="32" cy="24" r="3.6" fill="#10B981" />
          </g>
        </g>
      )}

      {/* Ancre Gravitationnelle — Literal bold geometric anchor with gold ring & violet core */}
      {id === 'passive_gravitational_anchor' && (
        <g>
          <circle cx="32" cy="34" r="24" fill={`url(#${g('haloViolet')})`} opacity="0.65" />
          {/* Top shackle ring */}
          <circle cx="32" cy="12" r="6" fill="none" stroke={`url(#${g('gold')})`} strokeWidth="4.2" />
          <circle cx="32" cy="12" r="6" fill="none" stroke={stroke} strokeWidth="1.4" />
          {/* Crossbar */}
          <line x1="18" y1="24" x2="46" y2="24" stroke="#FACC15" strokeWidth="6" strokeLinecap="round" />
          <line x1="18" y1="24" x2="46" y2="24" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
          {/* Vertical heavy shaft */}
          <line x1="32" y1="18" x2="32" y2="52" stroke="#FACC15" strokeWidth="6.5" strokeLinecap="round" />
          <line x1="32" y1="18" x2="32" y2="52" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
          {/* Curved anchor flukes */}
          <path d="M12 36 C12 56 52 56 52 36" fill="none" stroke={`url(#${g('violet')})`} strokeWidth="7" strokeLinecap="round" />
          <path d="M12 36 C12 56 52 56 52 36" fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
          {/* Fluke arrow tips */}
          <polygon points="12,30 6,41 18,41" fill="#A855F7" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="52,30 46,41 58,41" fill="#A855F7" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </g>
      )}
    </svg>
  );
}
