import { useState } from 'react';
import { GAME_VERSION } from '../game/version';
import type { AbilityId, EnemyKind } from '../game/types';

const ICON_BASE = `${import.meta.env.BASE_URL}assets/icons/`;
const ICON_VER = `?v=${GAME_VERSION}`;

function getAbilityIconFile(id: AbilityId): string {
  return id.startsWith('passive_') ? `${id}.png` : `weapon_${id}.png`;
}

const UI_ICON_FILE: Record<UiIconKind, string> = {
  play: 'ui_play.png',
  pause: 'ui_pause.png',
  sound_on: 'ui_sound_on.png',
  sound_off: 'ui_sound_off.png',
  codex: 'ui_codex.png',
  dice: 'ui_dice.png',
  refresh: 'ui_refresh.png',
  close: 'ui_close.png',
  settings: 'ui_settings.png',
  check: 'ui_check.png',
  lock: 'ui_lock.png',
  target: 'ui_target.png',
  filter: 'ui_filter.png',
  trophy: 'ui_trophy.png',
  star: 'ui_star.png',
  tesseract: 'ui_tesseract.png',
  kill_medal: 'kill_tier_medal.png',
  kill_crown: 'kill_crown.png',
};

export function MonolithMark({ size = 32, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Subtle chromatic diffraction twin edges */}
      <rect x="4" y="5" width="26" height="26" stroke="#EF4444" strokeOpacity="0.45" strokeWidth="1.5" />
      <rect x="6" y="5" width="26" height="26" stroke="#06B6D4" strokeOpacity="0.45" strokeWidth="1.5" />
      {/* Outer hollow cube wireframe */}
      <rect x="5" y="5" width="26" height="26" stroke="#0E0E10" strokeWidth="2.6" />
      {/* Inner hollow cube wireframe */}
      <rect x="12" y="12" width="12" height="12" fill="#FFFFFF" fillOpacity="0.4" stroke="#0E0E10" strokeWidth="2.2" />
      {/* 4D connecting struts */}
      <line x1="5" y1="5" x2="12" y2="12" stroke="#0E0E10" strokeWidth="2.2" />
      <line x1="31" y1="5" x2="24" y2="12" stroke="#0E0E10" strokeWidth="2.2" />
      <line x1="5" y1="31" x2="12" y2="24" stroke="#0E0E10" strokeWidth="2.2" />
      <line x1="31" y1="31" x2="24" y2="24" stroke="#0E0E10" strokeWidth="2.2" />
      {/* Corner joints */}
      <rect x="3.5" y="3.5" width="3.2" height="3.2" fill="#0E0E10" />
      <rect x="29.3" y="3.5" width="3.2" height="3.2" fill="#0E0E10" />
      <rect x="3.5" y="29.3" width="3.2" height="3.2" fill="#0E0E10" />
      <rect x="29.3" y="29.3" width="3.2" height="3.2" fill="#0E0E10" />
    </svg>
  );
}

interface WeaponIconProps {
  id: AbilityId;
  size?: number;
  tone?: 'dark' | 'light';
  isAwakened?: boolean;
  detailed?: boolean;
  className?: string;
}

export function WeaponIcon({
  id,
  size = 24,
  tone = 'dark',
  isAwakened = false,
  detailed = false,
  className = '',
}: WeaponIconProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!imgFailed) {
    return (
      <img
        src={`${ICON_BASE}${getAbilityIconFile(id)}${ICON_VER}`}
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`inline-block shrink-0 object-contain select-none pointer-events-none ${className}`}
        style={{
          width: size,
          height: size,
          filter: tone === 'light' ? 'brightness(0) invert(1)' : undefined,
        }}
      />
    );
  }

  const ink = tone === 'light' ? '#F8F8F6' : '#0E0E10';
  const facetBright = tone === 'light' ? '#EAEAE6' : '#F4F4F0';
  const facetMid = tone === 'light' ? '#A1A1AA' : '#B8BAC0';
  const facetDark = tone === 'light' ? '#52525B' : isAwakened ? '#27272A' : '#64666E';
  const energyGold = isAwakened ? '#FACC15' : '#F59E0B';
  const prismRed = '#EF4444';
  const prismCyan = '#06B6D4';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {detailed && (
        <g opacity={isAwakened ? '0.92' : '0.55'}>
          {/* Precision architectural drafting ring & cardinal ticks */}
          <circle
            cx="16"
            cy="16"
            r="14.2"
            stroke={isAwakened ? '#D97706' : ink}
            strokeWidth={isAwakened ? '0.85' : '0.6'}
            strokeDasharray={isAwakened ? '3 1.8' : '2 2.4'}
            opacity={isAwakened ? '0.7' : '0.32'}
          />
          <path
            d="M16 0.8V2.8M16 29.2V31.2M0.8 16H2.8M29.2 16H31.2"
            stroke={isAwakened ? '#B45309' : ink}
            strokeWidth="0.9"
            opacity="0.55"
          />
          {isAwakened && (
            <>
              <polygon
                points="16,2.2 29.8,16 16,29.8 2.2,16"
                fill="none"
                stroke="#F59E0B"
                strokeWidth="0.85"
                opacity="0.5"
              />
              <circle cx="16" cy="16" r="11.5" fill="#FEF08A" fillOpacity="0.22" />
            </>
          )}
        </g>
      )}
      {id === 'lance' && (
        <>
          {/* Cast shadow + chromatic edge */}
          <polygon points="27,6 15,21 11,17" fill="#0E0E10" fillOpacity="0.18" transform="translate(1.5, 2)" />
          <path d="M5 27L16 16" stroke={ink} strokeWidth="2.8" strokeLinecap="square" />
          {/* 3D 2-facet spearhead */}
          <polygon points="27,5 16,16 11,11" fill={facetBright} stroke={ink} strokeWidth="2" strokeLinejoin="miter" />
          <polygon points="27,5 21,21 16,16" fill={facetDark} stroke={ink} strokeWidth="2" strokeLinejoin="miter" />
          <polygon points="8,24 4,28 8,28" fill={ink} />
          <circle cx="27" cy="5" r="1.8" fill="#FFFFFF" />
        </>
      )}

      {id === 'laser' && (
        <>
          {/* Prism emitter block */}
          <polygon points="4,10 11,6 11,26 4,22" fill={facetMid} stroke={ink} strokeWidth="2" />
          <polygon points="7.5,8 11,6 11,26 7.5,24" fill={facetDark} stroke={ink} strokeWidth="1.6" />
          {/* Prismatic optical dispersion beam (red/cyan fringes + incandescent white spine) */}
          <polygon points="12,11 30,8 30,14 12,14" fill={prismRed} fillOpacity="0.82" />
          <polygon points="12,18 30,18 30,24 12,21" fill={prismCyan} fillOpacity="0.82" />
          <rect x="11" y="13" width="19" height="6" fill="#FFFFFF" stroke={ink} strokeWidth="1.8" />
          <circle cx="11" cy="16" r="2.6" fill="#FFFFFF" stroke={ink} strokeWidth="1.8" />
        </>
      )}

      {id === 'orbit' && (
        <>
          <ellipse
            cx="16"
            cy="16"
            rx="12"
            ry="5.5"
            transform="rotate(-28 16 16)"
            stroke={ink}
            strokeWidth="2.2"
          />
          {/* Sculpted central diamond core */}
          <polygon points="16,10 21,16 16,22 11,16" fill={facetBright} stroke={ink} strokeWidth="2" />
          <polygon points="16,10 21,16 16,22" fill={facetMid} stroke={ink} strokeWidth="1.6" />
          {/* Two 3D orbiting octahedron satellites */}
          <polygon points="25,6 29,10 25,14 21,10" fill={facetBright} stroke={ink} strokeWidth="1.8" />
          <polygon points="25,6 29,10 25,14" fill={facetDark} stroke={ink} strokeWidth="1.5" />
          <polygon points="7,18 11,22 7,26 3,22" fill={facetMid} stroke={ink} strokeWidth="1.8" />
        </>
      )}

      {id === 'familiar' && (
        <>
          {/* Orbiting spirit sentinel + aiming sky-cyan dart */}
          <path d="M5 24C4 16 8 9 15 7" stroke={prismCyan} strokeWidth="2" strokeLinecap="round" strokeDasharray="3 2" />
          <polygon points="14,5 21,15 14,25 7,15" fill={facetBright} stroke={ink} strokeWidth="2.1" />
          <polygon points="14,5 21,15 14,25" fill={facetMid} stroke={ink} strokeWidth="1.7" />
          <circle cx="14" cy="15" r="2.2" fill="#38BDF8" stroke={ink} strokeWidth="1.3" />
          {/* Fired projectile bolt */}
          <polygon points="29,12 22,15 24,10" fill="#38BDF8" stroke={ink} strokeWidth="1.6" />
          <line x1="19" y1="14" x2="24" y2="12" stroke={ink} strokeWidth="1.8" />
        </>
      )}

      {id === 'disc' && (
        <>
          {/* Motion trail arc */}
          <path d="M5 10C8 5 15 3 21 5" stroke={prismCyan} strokeWidth="2" strokeLinecap="round" />
          <path d="M27 22C24 27 17 29 11 27" stroke={prismRed} strokeWidth="2" strokeLinecap="round" />
          {/* Octagonal beveled blade */}
          <polygon
            points="16,4 24.5,7.5 28,16 24.5,24.5 16,28 7.5,24.5 4,16 7.5,7.5"
            fill={facetBright}
            stroke={ink}
            strokeWidth="2.1"
          />
          <polygon points="16,4 24.5,7.5 28,16 16,16" fill={facetMid} stroke={ink} strokeWidth="1.6" />
          <polygon points="16,10 22,16 16,22 10,16" fill={facetDark} stroke={ink} strokeWidth="2" />
          <circle cx="16" cy="16" r="2.2" fill="#FFFFFF" />
        </>
      )}

      {id === 'arc' && (
        <>
          {/* Electric plasma halo behind bolt */}
          <path
            d="M19 3L7 17H14.5L12 29L25 14H17.5L19 3Z"
            stroke={energyGold}
            strokeWidth="4.5"
            strokeLinejoin="miter"
            strokeOpacity="0.45"
          />
          <path
            d="M19 3L7 17H14.5L12 29L25 14H17.5L19 3Z"
            fill="#FFFFFF"
            stroke={ink}
            strokeWidth="2.1"
            strokeLinejoin="miter"
          />
          {/* Secondary fork spark */}
          <path d="M23 7L27 4M6 23L3 26" stroke={ink} strokeWidth="2" strokeLinecap="square" />
        </>
      )}

      {id === 'quake' && (
        <>
          {/* Chromatic outer diffraction halo */}
          <circle cx="16" cy="16" r="12.5" stroke={prismRed} strokeWidth="2" strokeOpacity="0.65" />
          <circle cx="16" cy="16" r="10.5" stroke={prismCyan} strokeWidth="2" strokeOpacity="0.7" />
          <polygon points="16,4 28,16 16,28 4,16" fill={facetBright} fillOpacity="0.35" stroke={ink} strokeWidth="2" />
          <polygon points="16,9 23,16 16,23 9,16" fill={facetMid} stroke={ink} strokeWidth="2" />
          <rect x="13" y="13" width="6" height="6" transform="rotate(45 16 16)" fill="#FFFFFF" stroke={ink} strokeWidth="1.8" />
        </>
      )}

      {id === 'mortar' && (
        <>
          {/* Falling isometric heavy monolith cube */}
          <polygon points="16,4 25,9 16,14 7,9" fill={facetBright} stroke={ink} strokeWidth="2" />
          <polygon points="7,9 16,14 16,23 7,18" fill={facetMid} stroke={ink} strokeWidth="2" />
          <polygon points="25,9 16,14 16,23 25,18" fill={facetDark} stroke={ink} strokeWidth="2" />
          {/* Ground shock crater rings */}
          <ellipse cx="16" cy="26.5" rx="11" ry="2.8" stroke={ink} strokeWidth="2" />
          <path d="M6 23L4 21M26 23L28 21" stroke={ink} strokeWidth="2" strokeLinecap="square" />
        </>
      )}

      {id === 'pylon' && (
        <>
          {/* Ground gravity well */}
          <ellipse cx="16" cy="25.5" rx="11" ry="3" fill={facetMid} stroke={ink} strokeWidth="2" />
          {/* 2-facet obelisk spire */}
          <polygon points="16,3 21,24 16,25" fill={facetDark} stroke={ink} strokeWidth="2" />
          <polygon points="16,3 11,24 16,25" fill={facetBright} stroke={ink} strokeWidth="2" />
          {/* Inward pull chevrons */}
          <path d="M4 11L8 14L4 17M28 11L24 14L28 17" stroke={ink} strokeWidth="2.1" strokeLinecap="square" />
        </>
      )}

      {id === 'passive_damage' && (
        <>
          <polygon points="16,4 26,23 16,23" fill={facetDark} stroke={ink} strokeWidth="2" />
          <polygon points="16,4 6,23 16,23" fill={facetBright} stroke={ink} strokeWidth="2" />
          <polygon points="16,12 21,22 11,22" fill={energyGold} stroke={ink} strokeWidth="1.8" />
          <rect x="6" y="25" width="20" height="3" fill={ink} />
        </>
      )}

      {id === 'passive_reload' && (
        <>
          <polygon points="6,7 14,16 6,25 4,22 10,16 4,10" fill={facetMid} stroke={ink} strokeWidth="1.8" />
          <polygon points="14,7 22,16 14,25 12,22 18,16 12,10" fill={facetBright} stroke={ink} strokeWidth="1.8" />
          <polygon points="22,7 29,16 22,25 20,22 25.5,16 20,10" fill={energyGold} stroke={ink} strokeWidth="1.8" />
        </>
      )}

      {id === 'passive_area' && (
        <>
          <rect x="4" y="4" width="24" height="24" stroke={ink} strokeWidth="2" strokeDasharray="4 3" />
          <polygon points="16,8 24,16 16,24 8,16" fill={facetMid} stroke={ink} strokeWidth="2" />
          <rect x="13" y="13" width="6" height="6" fill="#FFFFFF" stroke={ink} strokeWidth="2" />
          <path d="M4 4L9 9M28 4L23 9M4 28L9 23M28 28L23 23" stroke={ink} strokeWidth="1.8" />
        </>
      )}

      {id === 'scythe' && (
        <g stroke={ink} strokeWidth={1.6}><path d="M3 17Q4 5 17 3L12 7Q6 10 3 17Z" fill={prismCyan}/><path d="M5 27 14 12 29 3 20 19Z" fill={facetBright}/><path d="M5 27 29 3 20 19Z" fill={facetMid}/></g>
      )}

      {id === 'vortex' && (
        <>
          {/* Swirl rift outer arms + dark singularity core */}
          <circle cx="16" cy="16" r="12" stroke={prismCyan} strokeWidth="1.8" strokeDasharray="5 3" />
          <path
            d="M16 4C23 4 27 10 25 16C23 22 17 26 11 24"
            stroke={ink}
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          <path
            d="M16 28C9 28 5 22 7 16C9 10 15 6 21 8"
            stroke={prismRed}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <polygon points="16,10 22,16 16,22 10,16" fill="#0E0E10" stroke="#FFFFFF" strokeWidth="1.6" />
          <circle cx="16" cy="16" r="2.4" fill="#FFFFFF" />
        </>
      )}

      {id === 'whip' && (
        <>
          {/* Snapping geometric prism energy lash */}
          <path
            d="M4 24C9 23 11 16 16 14C21 12 24 16 28 8"
            stroke={prismRed}
            strokeWidth="4.2"
            strokeOpacity="0.45"
            strokeLinecap="round"
          />
          <path
            d="M4 24C9 23 11 16 16 14C21 12 24 16 28 8"
            stroke={ink}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <polygon points="29,6 25,12 22,8" fill={facetBright} stroke={ink} strokeWidth="1.7" />
          <polygon points="3,25 8,22 7,27" fill={facetDark} stroke={ink} strokeWidth="1.7" />
          <path d="M13 10L16 6M22 18L26 20" stroke={prismCyan} strokeWidth="1.8" strokeLinecap="square" />
        </>
      )}

      {id === 'trail' && (
        <>
          {/* Stepping luminous geometric prism tiles trailing behind */}
          <polygon points="8,24 14,20 20,24 14,28" fill={energyGold} stroke={ink} strokeWidth="1.8" />
          <polygon points="13,17 19,13 25,17 19,21" fill={prismRed} fillOpacity="0.82" stroke={ink} strokeWidth="1.9" />
          <polygon points="17,10 23,6 29,10 23,14" fill={facetBright} stroke={ink} strokeWidth="2" />
          <path d="M14 20V16M19 13V9M23 6V3" stroke={ink} strokeWidth="1.7" strokeLinecap="square" />
        </>
      )}

      {id === 'star_boomerang' && (
        <>
          {/* Fiery meteor envelope aura / bubble */}
          <circle cx="16" cy="16" r="11" fill="none" stroke={prismRed} strokeWidth="2.2" strokeDasharray="3 2" />
          {/* 5-pointed sharp star */}
          <polygon
            points="16,3 19.5,12 29,12 21.5,18 24.5,27 16,21.5 7.5,27 10.5,18 3,12 12.5,12"
            fill={facetBright}
            stroke={ink}
            strokeWidth="2.1"
            strokeLinejoin="miter"
          />

        </>
      )}

      {id === 'tesseract_mines' && (
        <>
          {/* Nested isometric tesseract hypercube with corner pulses */}
          <polygon points="16,4 26,10 26,22 16,28 6,22 6,10" fill={facetBright} stroke={ink} strokeWidth="2.2" />
          <polygon points="16,4 26,10 16,16 6,10" fill={facetMid} stroke={ink} strokeWidth="1.6" />
          <polygon points="16,16 26,10 26,22 16,28" fill={facetDark} stroke={ink} strokeWidth="1.6" />
          <rect x="11.5" y="11.5" width="9" height="9" fill="none" stroke={energyGold} strokeWidth="2" transform="rotate(45 16 16)" />
          <circle cx="16" cy="16" r="2.2" fill={prismRed} />
        </>
      )}

      {id === 'pendulum' && (
        <>
          {/* Foucault Pendulum: zenithal anchor, rosette sweep arc, and faceted bipyramid counterweight */}
          <path d="M5 24C10 29 22 29 27 24" stroke={prismCyan} strokeWidth="1.9" strokeDasharray="3 2" />
          <line x1="16" y1="3" x2="20" y2="14" stroke={ink} strokeWidth="2.1" strokeLinecap="square" />
          <circle cx="16" cy="4" r="2.2" fill={energyGold} stroke={ink} strokeWidth="1.5" />
          <polygon points="20,12 26,19 20,28 14,19" fill={facetBright} stroke={ink} strokeWidth="2.1" strokeLinejoin="miter" />
          <polygon points="20,12 26,19 20,28" fill={facetDark} fillOpacity="0.65" />
          <line x1="14" y1="19" x2="26" y2="19" stroke={energyGold} strokeWidth="1.6" />
        </>
      )}

      {id === 'diapason' && (
        <>
          {/* Fractal Diapason: geometric tuning fork with concentric harmonic ripples */}
          <path d="M5 10C3 14 3 18 5 22M27 10C29 14 29 18 27 22" stroke={prismCyan} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M10 5V15C10 18.5 12.6 21 16 21C19.4 21 22 18.5 22 15V5" fill="none" stroke={ink} strokeWidth="2.6" strokeLinecap="square" />
          <path d="M10 5V15C10 18.5 12.6 21 16 21C19.4 21 22 18.5 22 15V5" fill="none" stroke={facetBright} strokeWidth="1.1" strokeLinecap="square" />
          <line x1="16" y1="21" x2="16" y2="29" stroke={ink} strokeWidth="2.6" strokeLinecap="square" />
          <polygon points="16,9 19,13 16,17 13,13" fill={energyGold} stroke={ink} strokeWidth="1.4" />
        </>
      )}

      {id === 'guillotine' && (
        <>
          {/* Orthogonal Guillotine: architectural corner frame + twin converging blades + cut line */}
          <path d="M4 10V4H10M22 4H28V10M28 22V28H22M10 28H4V22" fill="none" stroke={ink} strokeWidth="2.2" strokeLinecap="square" />
          <line x1="16" y1="4" x2="16" y2="28" stroke={prismRed} strokeWidth="1.8" strokeDasharray="3 2" />
          <polygon points="6,8 13,12 13,20 6,24" fill={facetBright} stroke={ink} strokeWidth="1.9" />
          <polygon points="26,8 19,12 19,20 26,24" fill={facetMid} stroke={ink} strokeWidth="1.9" />
          <circle cx="16" cy="16" r="2.1" fill={energyGold} />
        </>
      )}

      {id === 'minkowski' && (
        <>
          {/* Minkowski Mirror: staggered translucent temporal tesseract reflections */}
          <line x1="7" y1="24" x2="23" y2="9" stroke={prismCyan} strokeWidth="1.7" strokeDasharray="2.5 2.5" />
          <polygon points="9,17 15,20.5 15,27 9,30 3,27 3,20.5" fill={facetDark} fillOpacity="0.4" stroke={ink} strokeWidth="1.6" />
          <polygon points="16,11 22,14.5 22,21 16,24.5 10,21 10,14.5" fill={prismCyan} fillOpacity="0.35" stroke={ink} strokeWidth="1.8" />
          <polygon points="22,4 29,8 29,16 22,20 15,16 15,8" fill={facetBright} stroke={ink} strokeWidth="2.1" />
          <polygon points="22,8 25.5,10 25.5,14 22,16 18.5,14 18.5,10" fill={energyGold} stroke={ink} strokeWidth="1.3" />
        </>
      )}

      {id === 'prism_array' && (
        <g stroke={ink} strokeWidth={1.6}><path d="M11 13 8 27H24L21 13" fill={prismCyan}/><path d="M16 13V27" stroke={prismRed}/><ellipse cx="16" cy="27" rx="12" ry="3" fill="none"/><path d="M16 1 25 8 16 16 7 8Z" fill={facetBright}/><path d="M7 8H25L16 16Z" fill={facetMid}/></g>
      )}

      {id === 'hyperfold' && (
        <g stroke={ink} strokeWidth={1.6}><path d="M16 9 23 13 23 20 16 24 9 20 9 13Z" fill={facetMid}/><path d="M9 13 16 17 23 13M16 17V24" fill="none"/>{[0,72,144,216,288].map(a=><path key={a} transform={`rotate(${a} 16 16)`} d="M16 1 19 5 16 8 13 5Z" fill={energyGold}/>) }</g>
      )}

      {id === 'solar_beam' && (
        <g stroke={ink} strokeWidth={1.6}>
          {/* Horizontal Blazing Warm Solar Bifrost Beam */}
          <path d="M11 11 L31 9 L31 23 L11 21 Z" fill={energyGold} stroke={ink} strokeWidth={1.8} />
          <path d="M11 14 L31 13 L31 19 L11 18 Z" fill="#FFFBEB" stroke="none" />
          {/* Ground burn cracks */}
          <path d="M12 25 L18 24 L24 26 L30 24" stroke={prismRed} strokeWidth={1.5} fill="none" />
          {/* Vertical Glass Aperture Lens ("trou de verre vertical") */}
          <ellipse cx="11" cy="16" rx="3.5" ry="10.5" fill={prismCyan} fillOpacity="0.4" stroke={ink} strokeWidth={2.0} />
          <ellipse cx="11" cy="16" rx="1.8" ry="6.5" fill="#FFFFFF" fillOpacity="0.8" stroke="none" />
          {/* Focal particles gathering inward */}
          <circle cx="3" cy="9" r="1.3" fill={energyGold} />
          <circle cx="5" cy="23" r="1.2" fill={energyGold} />
          <circle cx="6" cy="15" r="1.4" fill="#FFFFFF" />
        </g>
      )}

      {id === 'kaleideod' && (
        <g stroke={ink} strokeWidth={1.5}>
          {/* 3 Stained-glass faceted prism plates in high airspace */}
          <polygon points="6,4 12,2 14,8 9,11 5,8" fill="#C084FC" stroke={ink} strokeWidth={1.7} />
          <polygon points="17,3 24,5 26,11 20,13 16,9" fill="#818CF8" stroke={ink} strokeWidth={1.7} />
          <polygon points="21,17 28,15 30,22 25,26 19,23" fill="#38BDF8" stroke={ink} strokeWidth={1.7} />
          {/* Fine needle resonance laser beams */}
          <line x1="9" y1="11" x2="16" y2="23" stroke="#38BDF8" strokeWidth={1.6} strokeDasharray="1.5 1" />
          <line x1="20" y1="13" x2="16" y2="23" stroke="#818CF8" strokeWidth={1.6} strokeDasharray="1.5 1" />
          <line x1="21" y1="17" x2="16" y2="23" stroke="#C084FC" strokeWidth={1.6} />
          {/* Harmonic Refraction convergence star */}
          <polygon points="16,19 17.5,22.5 21,23 17.5,24.5 16,28 14.5,24.5 11,23 14.5,22.5" fill={energyGold} stroke={ink} strokeWidth={1.3} />
        </g>
      )}

      {id === 'barrier_3d' && (
        <g stroke={ink} strokeWidth={1.6} strokeLinejoin="round">
          {/* Emerging ground fissures */}
          <path d="M4 26 L9 24 M23 24 L28 26 M12 27 L16 29 L20 27" stroke={ink} strokeWidth={1.3} fill="none" />
          {/* Left & right angled octagon prism wall segments */}
          <polygon points="4,13 11,10 11,23 4,25" fill="#F1F5F9" />
          <polygon points="21,10 28,13 28,25 21,23" fill="#E2E8F0" />
          {/* Center faceted white monolith wall with subtle iridescent bevel */}
          <polygon points="11,8 21,8 21,23 11,23" fill="#FFFFFF" />
          <polygon points="11,8 16,5 21,8" fill={prismCyan} fillOpacity="0.65" />
          <polygon points="11,14 21,11 21,16 11,19" fill="#C4B5FD" fillOpacity="0.45" stroke="none" />
          {/* Ricochet spark */}
          <path d="M16 15 L23 6 L26 8" stroke={energyGold} strokeWidth={1.8} fill="none" />
        </g>
      )}

      {id === 'cube_volley' && (
        <g stroke={ink} strokeWidth={1.7} strokeLinejoin="round">
          {/* Arc trajectory guides */}
          <path d="M6 22 Q16 13 27 8" stroke={prismCyan} strokeWidth={1.5} strokeDasharray="2.5 2" fill="none" />
          <path d="M6 24 Q17 20 27 21" stroke={ink} strokeWidth={1.2} strokeOpacity={0.35} fill="none" />
          {/* Three small chamfered white cubes fanning outward */}
          <polygon points="10,7 16,7 16,13 10,13" fill="#FFFFFF" />
          <polygon points="16,7 18.5,5.2 18.5,11 16,13" fill="#CBD5E1" />
          <polygon points="10,7 12.5,5.2 18.5,5.2 16,7" fill="#F8FAFC" />

          <polygon points="18,12 24,12 24,18 18,18" fill="#FFFFFF" />
          <polygon points="24,12 26.5,10.2 26.5,16 24,18" fill="#CBD5E1" />
          <polygon points="18,12 20.5,10.2 26.5,10.2 24,12" fill="#F8FAFC" />

          <polygon points="11,19 17,19 17,25 11,25" fill="#FFFFFF" />
          <polygon points="17,19 19.5,17.2 19.5,23 17,25" fill="#CBD5E1" />
          <polygon points="11,19 13.5,17.2 19.5,17.2 17,19" fill="#F8FAFC" />
        </g>
      )}

      {id === 'passive_reactive_armor' && (
        <>
          {/* Nanocomposite composite armor crest with outward deflection spikes */}
          <polygon points="16,3 27,8 27,19 16,29 5,19 5,8" fill={facetDark} stroke={ink} strokeWidth="2.2" />
          <polygon points="16,7 23,11 23,18 16,25 9,18 9,11" fill={facetBright} stroke={ink} strokeWidth="1.8" />
          <path d="M16 11V21M11 16H21" stroke={prismCyan} strokeWidth="2.4" strokeLinecap="square" />
          <path d="M2 13L5 14M30 13L27 14M2 18L5 17M30 18L27 17" stroke={energyGold} strokeWidth="2" strokeLinecap="square" />
        </>
      )}

      {id === 'passive_hull' && (
        <>
          <polygon
            points="16,3 26,8.5 26,20.5 16,29 6,20.5 6,8.5"
            fill={facetMid}
            stroke={ink}
            strokeWidth="2.2"
          />
          <polygon points="16,3 26,8.5 26,20.5 16,29" fill={facetDark} fillOpacity="0.45" />
          <path d="M16 10V22M10 16H22" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="square" />
          <path d="M16 10V22M10 16H22" stroke={ink} strokeWidth="1.6" strokeLinecap="square" />
        </>
      )}

      {id === 'passive_crit' && (
        <>
          {/* 4-point sharp critical prism star */}
          <polygon
            points="16,2 20,12 30,16 20,20 16,30 12,20 2,16 12,12"
            fill={energyGold}
            stroke={ink}
            strokeWidth="2"
            strokeLinejoin="miter"
          />
          <polygon points="16,8 19,16 16,24 13,16" fill="#FFFFFF" />
          <circle cx="16" cy="16" r="2.4" fill={prismRed} />
        </>
      )}

      {id === 'passive_vampirism' && (
        <>
          {/* Crimson siphon drop */}
          <path
            d="M16 4C16 4 24 13.5 24 19.5C24 24 20.4 27.5 16 27.5C11.6 27.5 8 24 8 19.5C8 13.5 16 4 16 4Z"
            fill={prismRed}
            stroke={ink}
            strokeWidth="2.1"
          />
          <path d="M16 12V22M12 17H20" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="square" />
        </>
      )}

      {id === 'passive_echo' && (
        <>
          {/* Twin offset ghost diamonds representing temporal echo */}
          <polygon
            points="12,6 20,14 12,22 4,14"
            fill={prismCyan}
            fillOpacity="0.45"
            stroke={prismCyan}
            strokeWidth="2"
          />
          <polygon
            points="20,10 28,18 20,26 12,18"
            fill={facetBright}
            stroke={ink}
            strokeWidth="2.1"
          />
          <circle cx="20" cy="18" r="2.2" fill={ink} />
        </>
      )}

      {id === 'passive_thorns' && (
        <>
          {/* Spiked reactive hexagon shield */}
          <polygon
            points="16,4 26,10 26,22 16,28 6,22 6,10"
            fill={facetBright}
            stroke={ink}
            strokeWidth="2.1"
          />
          <path
            d="M16 1V5M16 27V31M3 10L6 11M29 10L26 11M3 22L6 21M29 22L26 21"
            stroke={prismCyan}
            strokeWidth="2.3"
            strokeLinecap="square"
          />
          <polygon points="16,10 21,16 16,22 11,16" fill={energyGold} stroke={ink} strokeWidth="1.6" />
        </>
      )}
      {id === 'passive_extension' && (
        <>
          <polygon points="16,3 27,8.5 27,23.5 16,29 5,23.5 5,8.5" fill={facetBright} stroke={ink} strokeWidth="2.1" />
          <path d="M16 8V24M10 16H22" stroke={energyGold} strokeWidth="2.8" strokeLinecap="square" />
          <circle cx="16" cy="16" r="3" fill={prismCyan} />
        </>
      )}
      {id === 'passive_spectral_void' && (
        <>
          <polygon points="16,4 26,16 16,28 6,16" fill={prismCyan} fillOpacity="0.4" stroke={ink} strokeWidth="2" />
          <path d="M4 16H28M12 10L20 22M20 10L12 22" stroke={ink} strokeWidth="2" strokeLinecap="square" />
        </>
      )}
      {id === 'passive_renaissance' && (
        <>
          <circle cx="16" cy="16" r="11" fill={energyGold} fillOpacity="0.35" stroke={ink} strokeWidth="2" />
          <polygon points="16,4 19,13 28,16 19,19 16,28 13,19 4,16 13,13" fill={energyGold} stroke={ink} strokeWidth="2.1" />
          <circle cx="16" cy="16" r="3.5" fill={prismRed} />
        </>
      )}
      {id === 'passive_dimensional_dodge' && (
        <>
          <polygon points="16,3 27,10 27,22 16,29 5,22 5,10" fill={facetDark} stroke={ink} strokeWidth="2" />
          <rect x="9" y="9" width="14" height="14" fill="none" stroke={prismRed} strokeWidth="2.4" transform="rotate(45 16 16)" />
          <circle cx="16" cy="16" r="2.5" fill={energyGold} />
        </>
      )}
      {id === 'passive_warp_acceleration' && (
        <>
          <path d="M4 16H24M18 10L26 16L18 22" stroke={prismCyan} strokeWidth="2.8" strokeLinecap="square" strokeLinejoin="miter" />
          <path d="M2 12H12M2 20H12" stroke={energyGold} strokeWidth="2.2" strokeLinecap="square" />
        </>
      )}
      {id === 'passive_gravitational_anchor' && (
        <>
          <circle cx="16" cy="16" r="10" fill="none" stroke={ink} strokeWidth="2" strokeDasharray="3 3" />
          <circle cx="16" cy="16" r="4" fill={energyGold} stroke={ink} strokeWidth="2" />
          <path d="M16 2V6M16 26V30M2 16H6M26 16H30" stroke={prismCyan} strokeWidth="2.2" strokeLinecap="square" />
        </>
      )}
    </svg>
  );
}

export function EnemySculptIcon({
  kind,
  unlocked = true,
  size = 34,
}: {
  kind: EnemyKind;
  unlocked?: boolean;
  size?: number;
}) {
  const light = unlocked ? '#D4D5DA' : '#D4D4D0';
  const mid = unlocked ? '#8B8D96' : '#BDBDC0';
  const dark = unlocked ? '#484A52' : '#9C9CA0';
  const ink = '#0E0E10';

  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      {kind === 'tetra_dart' && (
        <>
          <polygon points="16,4 27,25 16,21" fill={dark} stroke={ink} strokeWidth="2" strokeLinejoin="miter" />
          <polygon points="16,4 5,25 16,21" fill={light} stroke={ink} strokeWidth="2" strokeLinejoin="miter" />
        </>
      )}
      {kind === 'octa_drone' && (
        <>
          <polygon points="16,2 24,16 16,16" fill={mid} stroke={ink} strokeWidth="2" />
          <polygon points="16,2 8,16 16,16" fill={light} stroke={ink} strokeWidth="2" />
          <polygon points="16,30 24,16 16,16" fill={dark} stroke={ink} strokeWidth="2" />
          <polygon points="16,30 8,16 16,16" fill={mid} stroke={ink} strokeWidth="2" />
        </>
      )}
      {kind === 'cube_heavy' && (
        <>
          <polygon points="16,5 26,10.5 16,16 6,10.5" fill={light} stroke={ink} strokeWidth="2" />
          <polygon points="6,10.5 16,16 16,27 6,21.5" fill={mid} stroke={ink} strokeWidth="2" />
          <polygon points="26,10.5 16,16 16,27 26,21.5" fill={dark} stroke={ink} strokeWidth="2" />
        </>
      )}
      {kind === 'prism_turret' && (
        <>
          <polygon points="16,4 26,25 16,27" fill={dark} stroke={ink} strokeWidth="2" />
          <polygon points="16,4 6,25 16,27" fill={light} stroke={ink} strokeWidth="2" />
          <circle cx="16" cy="17" r="2.5" fill="#E11D48" stroke={ink} strokeWidth="1.6" />
        </>
      )}
      {kind === 'orb_caster' && (
        <>
          <polygon
            points="16,3 27,10 27,22 16,29 5,22 5,10"
            fill={mid}
            stroke={ink}
            strokeWidth="2"
          />
          <polygon points="16,3 27,10 16,16 5,10" fill={light} stroke={ink} strokeWidth="1.6" />
          <circle cx="16" cy="17" r="3.4" fill="#F43F5E" stroke={ink} strokeWidth="1.6" />
          <circle cx="16" cy="17" r="1.2" fill="#FFFFFF" />
        </>
      )}
      {kind === 'spike_star' && (
        <>
          <polygon points="16,3 26,21 6,21" fill={mid} stroke={ink} strokeWidth="2" />
          <polygon points="16,29 26,11 6,11" fill={light} fillOpacity="0.85" stroke={ink} strokeWidth="2" />
        </>
      )}
      {kind === 'dodeca_guard' && (
        <>
          <polygon
            points="16,4 26,9.5 26,22.5 16,28 6,22.5 6,9.5"
            fill={mid}
            stroke={ink}
            strokeWidth="2"
          />
          <polygon points="16,4 26,9.5 16,15 6,9.5" fill={light} stroke={ink} strokeWidth="1.8" />
          <polygon points="16,15 26,9.5 26,22.5 16,28" fill={dark} stroke={ink} strokeWidth="1.8" />
        </>
      )}
      {kind === 'obelisk_colossus' && (
        <>
          <polygon points="16,3 21,9 23,28 16,28" fill={dark} stroke={ink} strokeWidth="2" />
          <polygon points="16,3 11,9 9,28 16,28" fill={light} stroke={ink} strokeWidth="2" />
        </>
      )}
      {kind === 'torus_weaver' && (
        <>
          <polygon
            points="16,3 25,7 29,16 25,25 16,29 7,25 3,16 7,7"
            fill={mid}
            stroke={ink}
            strokeWidth="2"
          />
          <polygon points="16,3 25,7 21,11 16,9 11,11 7,7" fill={light} stroke={ink} strokeWidth="1.5" />
          <polygon points="16,29 25,25 21,21 16,23 11,21 7,25" fill={dark} stroke={ink} strokeWidth="1.5" />
          <polygon
            points="16,10 21,12.5 22,16 21,19.5 16,22 11,19.5 10,16 11,12.5"
            fill="#F5F5F3"
            stroke={ink}
            strokeWidth="1.8"
          />
          <circle cx="16" cy="16" r="2.2" fill="#E11D48" stroke={ink} strokeWidth="1.3" />
        </>
      )}
      {kind === 'chrono_sentinel' && (
        <>
          <polygon points="7,4 25,4 16,16" fill={light} stroke={ink} strokeWidth="2" strokeLinejoin="miter" />
          <polygon points="16,4 25,4 16,16" fill={mid} stroke={ink} strokeWidth="1.8" strokeLinejoin="miter" />
          <polygon points="16,16 25,28 7,28" fill={mid} stroke={ink} strokeWidth="2" strokeLinejoin="miter" />
          <polygon points="16,16 25,28 16,28" fill={dark} stroke={ink} strokeWidth="1.8" strokeLinejoin="miter" />
          <circle cx="16" cy="16" r="2.4" fill="#38BDF8" stroke={ink} strokeWidth="1.5" />
        </>
      )}
      {kind === 'cube_scout' && (
        <>
          <polygon points="16,8 23,12 16,16 9,12" fill={light} stroke={ink} strokeWidth="2" />
          <polygon points="9,12 16,16 16,24 9,20" fill={mid} stroke={ink} strokeWidth="2" />
          <polygon points="23,12 16,16 16,24 23,20" fill={dark} stroke={ink} strokeWidth="2" />
        </>
      )}
      {kind === 'cube_artillery' && (
        <>
          <rect x="5" y="5" width="22" height="22" fill={mid} stroke={ink} strokeWidth="2" />
          <polygon points="5,5 27,5 22,10 10,10" fill={light} stroke={ink} strokeWidth="1.5" />
          <polygon points="27,5 27,27 22,22 22,10" fill={dark} stroke={ink} strokeWidth="1.5" />
          <rect x="11" y="11" width="10" height="10" fill="#F5F5F3" stroke={ink} strokeWidth="2" />
          <rect x="13.5" y="13.5" width="5" height="5" fill="#F59E0B" />
        </>
      )}
      {kind === 'tetra_archer' && (
        <>
          <polygon points="16,3 28,27 4,27" fill={mid} stroke={ink} strokeWidth="2" strokeLinejoin="miter" />
          <polygon points="16,3 28,27 16,22" fill={dark} stroke={ink} strokeWidth="1.5" />
          <polygon points="16,12 22,23.5 10,23.5" fill="#F5F5F3" stroke={ink} strokeWidth="1.8" />
          <polygon points="16,13 18,19 16,17.5 14,19" fill="#EF4444" stroke={ink} strokeWidth="1" />
        </>
      )}
      {kind === 'torus_disc' && (
        <>
          <ellipse cx="16" cy="16" rx="11.5" ry="7.5" fill={mid} stroke={ink} strokeWidth="2" />
          <ellipse cx="16" cy="16" rx="5" ry="2.8" fill="#F5F5F3" stroke={ink} strokeWidth="1.8" />
        </>
      )}
      {kind === 'torus_sentinel' && (
        <>
          <ellipse cx="16" cy="16" rx="12" ry="6" transform="rotate(-28 16 16)" fill="none" stroke={ink} strokeWidth="3.8" />
          <ellipse cx="16" cy="16" rx="12" ry="6" transform="rotate(-28 16 16)" fill="none" stroke={light} strokeWidth="1.8" />
          <ellipse cx="16" cy="16" rx="12" ry="6" transform="rotate(28 16 16)" fill="none" stroke={ink} strokeWidth="3.8" />
          <ellipse cx="16" cy="16" rx="12" ry="6" transform="rotate(28 16 16)" fill="none" stroke={mid} strokeWidth="1.8" />
          <circle cx="16" cy="16" r="2.8" fill="#6366F1" stroke={ink} strokeWidth="1.5" />
        </>
      )}
      {kind === 'octa_prism' && (
        <>
          <polygon points="16,2 24,14 16,16 8,14" fill={light} stroke={ink} strokeWidth="2" />
          <polygon points="16,30 24,18 16,16 8,18" fill={dark} stroke={ink} strokeWidth="2" />
          <rect x="6" y="14.5" width="20" height="3" fill="#10B981" stroke={ink} strokeWidth="1.5" />
        </>
      )}
      {kind === 'pylon_spark' && (
        <>
          <polygon points="16,3 21,16 16,28 11,16" fill={light} stroke={ink} strokeWidth="2" />
          <polygon points="16,3 21,16 16,28" fill={dark} stroke={ink} strokeWidth="1.6" />
        </>
      )}
      {kind === 'pylon_warden' && (
        <>
          <polygon points="11,5 21,5 23,28 9,28" fill={mid} stroke={ink} strokeWidth="2" />
          <polygon points="16,5 21,5 23,28 16,28" fill={dark} stroke={ink} strokeWidth="1.6" />
          <ellipse cx="16" cy="9" rx="8" ry="2.6" fill="none" stroke="#E11D48" strokeWidth="2.2" />
        </>
      )}
      {kind === 'boss_architect' && (
        <>
          <rect x="4" y="13" width="24" height="5" fill={mid} stroke={ink} strokeWidth="2" />
          <rect x="7" y="7" width="18" height="18" fill={dark} stroke={ink} strokeWidth="2" />
          <rect x="12" y="12" width="8" height="8" fill="#38BDF8" stroke={ink} strokeWidth="1.8" />
        </>
      )}
      {kind === 'boss_seraph' && (
        <>
          <rect x="5" y="5" width="22" height="22" fill="none" stroke={ink} strokeWidth="2.2" />
          <rect x="8" y="8" width="16" height="16" transform="rotate(45 16 16)" fill="none" stroke={ink} strokeWidth="2" />
          <rect x="11.5" y="11.5" width="9" height="9" fill="#F59E0B" stroke={ink} strokeWidth="1.8" />
        </>
      )}
      {kind === 'boss_leviathan' && (
        <>
          <rect x="3" y="9" width="3.5" height="14" fill={dark} stroke={ink} strokeWidth="1.7" />
          <rect x="25.5" y="9" width="3.5" height="14" fill={dark} stroke={ink} strokeWidth="1.7" />
          <rect x="11" y="4" width="10" height="7" fill={light} stroke={ink} strokeWidth="1.9" />
          <rect x="7" y="11" width="18" height="17" fill={mid} stroke={ink} strokeWidth="2" />
          <rect x="16" y="11" width="9" height="17" fill={dark} stroke={ink} strokeWidth="1.8" />
          <rect x="13" y="16" width="6" height="6" fill="#EF4444" stroke={ink} strokeWidth="1.4" />
        </>
      )}
      {kind === 'boss_mirage' && (
        <>
          <polygon points="6,10 10,22 2,22" fill={light} fillOpacity="0.65" stroke={ink} strokeWidth="1.6" />
          <polygon points="26,10 30,22 22,22" fill={mid} fillOpacity="0.65" stroke={ink} strokeWidth="1.6" />
          <polygon points="16,3 23,15 9,15" fill={light} stroke={ink} strokeWidth="2" />
          <polygon points="9,17 23,17 16,29" fill={dark} stroke={ink} strokeWidth="2" />
          <polygon points="16,13 19,17 13,17" fill="#FB7185" stroke={ink} strokeWidth="1.4" />
        </>
      )}
      {kind === 'boss_dunespire' && (
        <>
          <polygon points="6,26 16,22 26,26 16,29" fill={mid} stroke={ink} strokeWidth="1.8" />
          <polygon points="8,5 24,5 16,25" fill={light} stroke={ink} strokeWidth="2" />
          <polygon points="16,5 24,5 16,25" fill={dark} stroke={ink} strokeWidth="1.8" />
          <polygon points="16,9 19.5,15 12.5,15" fill="#F59E0B" stroke={ink} strokeWidth="1.5" />
        </>
      )}
      {kind === 'boss_sirocco' && (
        <>
          <polygon points="16,2 21,12 11,12" fill={light} stroke={ink} strokeWidth="1.8" />
          <polygon points="28,23 18,22 21,14" fill={dark} stroke={ink} strokeWidth="1.8" />
          <polygon points="4,23 11,14 14,22" fill={mid} stroke={ink} strokeWidth="1.8" />
          <polygon points="16,11 21,20 11,20" fill="#2DD4BF" stroke={ink} strokeWidth="1.8" />
        </>
      )}
      {kind === 'boss_caryatid' && (
        <>
          <rect x="5" y="4" width="22" height="5" fill={light} stroke={ink} strokeWidth="2" />
          <rect x="8" y="9" width="16" height="15" fill={mid} stroke={ink} strokeWidth="2" />
          <line x1="12.5" y1="9" x2="12.5" y2="24" stroke={ink} strokeWidth="1.5" />
          <line x1="16" y1="9" x2="16" y2="24" stroke={ink} strokeWidth="1.5" />
          <line x1="19.5" y1="9" x2="19.5" y2="24" stroke={ink} strokeWidth="1.5" />
          <rect x="6" y="24" width="20" height="4" fill={dark} stroke={ink} strokeWidth="2" />
        </>
      )}
      {kind === 'boss_keystone' && (
        <>
          <rect x="4" y="8" width="5" height="20" fill={dark} stroke={ink} strokeWidth="1.8" />
          <rect x="23" y="8" width="5" height="20" fill={dark} stroke={ink} strokeWidth="1.8" />
          <rect x="3" y="4" width="26" height="5" fill={light} stroke={ink} strokeWidth="2" />
          <polygon points="16,9 19,21 16,26 13,21" fill="#F97316" stroke={ink} strokeWidth="1.7" />
        </>
      )}
      {kind === 'boss_architrave' && (
        <>
          <rect x="3" y="6" width="26" height="6" fill={light} stroke={ink} strokeWidth="2" />
          <rect x="16" y="6" width="13" height="6" fill={mid} stroke={ink} strokeWidth="1.8" />
          <rect x="5.5" y="12" width="3" height="13" fill={dark} stroke={ink} strokeWidth="1.7" />
          <rect x="14" y="12" width="4" height="15" fill="#A78BFA" stroke={ink} strokeWidth="1.7" />
          <rect x="23.5" y="12" width="3" height="13" fill={dark} stroke={ink} strokeWidth="1.7" />
        </>
      )}
      {kind === 'boss_eclipse' && (
        <>
          <circle cx="16" cy="16" r="12" fill="none" stroke="#F59E0B" strokeWidth="2.4" />
          <ellipse cx="16" cy="16" rx="11" ry="4.5" transform="rotate(-25 16 16)" fill="none" stroke={ink} strokeWidth="2" />
          <circle cx="16" cy="16" r="6" fill="#0E0E10" stroke="#FFFFFF" strokeWidth="1.5" />
        </>
      )}
      {kind === 'boss_abyssal_bell' && (
        <>
          <ellipse cx="16" cy="8" rx="6" ry="2.5" fill={light} stroke={ink} strokeWidth="1.8" />
          <ellipse cx="16" cy="14" rx="9" ry="3.2" fill={mid} stroke={ink} strokeWidth="1.8" />
          <ellipse cx="16" cy="20" rx="12" ry="4" fill={dark} stroke={ink} strokeWidth="2" />
          <circle cx="16" cy="25" r="2.8" fill="#06B6D4" stroke={ink} strokeWidth="1.6" />
        </>
      )}
      {kind === 'boss_null_hydra' && (
        <>
          <circle cx="16" cy="16" r="10.5" fill="none" stroke="#E11D48" strokeWidth="1.8" />
          <circle cx="16" cy="6" r="3.6" fill={light} stroke={ink} strokeWidth="2" />
          <circle cx="25" cy="22" r="3.6" fill={dark} stroke={ink} strokeWidth="2" />
          <circle cx="7" cy="22" r="3.6" fill={mid} stroke={ink} strokeWidth="2" />
          <circle cx="16" cy="17" r="2.6" fill="#0E0E10" stroke="#E879F9" strokeWidth="1.6" />
        </>
      )}
      {kind === 'boss_bridgebreaker' && (
        <>
          <polygon points="8,9 12,17 8,25 4,17" fill={light} stroke={ink} strokeWidth="1.7" />
          <polygon points="24,9 28,17 24,25 20,17" fill={light} stroke={ink} strokeWidth="1.7" />
          <polygon points="16,4 23,16 16,28 9,16" fill={dark} stroke={ink} strokeWidth="2" />
          <polygon points="16,11 19,16 16,21 13,16" fill="#F59E0B" stroke={ink} strokeWidth="1.4" />
        </>
      )}
      {kind === 'boss_maelstrom' && (
        <>
          <polygon points="16,3 29,16 16,29 3,16" fill="none" stroke="#06B6D4" strokeWidth="2" />
          <rect x="7" y="7" width="18" height="18" fill="none" stroke={ink} strokeWidth="2" />
          <polygon points="16,9 23,16 16,23 9,16" fill={dark} stroke={ink} strokeWidth="1.8" />
          <polygon points="16,12 20,16 16,20 12,16" fill="#00E5FF" stroke={ink} strokeWidth="1.4" />
        </>
      )}
      {kind === 'boss_sovereign' && (
        <>
          <polygon points="16,2 30,16 16,30 2,16" fill={mid} fillOpacity="0.45" stroke={ink} strokeWidth="2.1" />
          <polygon points="16,7 24,16 16,25 8,16" fill={light} stroke={ink} strokeWidth="2" />
          <polygon points="16,7 24,16 16,25" fill={dark} stroke={ink} strokeWidth="1.8" />
          <polygon points="16,12 20,16 16,20 12,16" fill="#F59E0B" stroke={ink} strokeWidth="1.5" />
        </>
      )}
    </svg>
  );
}

export type UiIconKind =
  | 'play'
  | 'pause'
  | 'sound_on'
  | 'sound_off'
  | 'codex'
  | 'dice'
  | 'refresh'
  | 'close'
  | 'settings'
  | 'check'
  | 'lock'
  | 'target'
  | 'filter'
  | 'trophy'
  | 'star'
  | 'tesseract'
  | 'kill_medal'
  | 'kill_crown';

export function UiIcon({
  kind,
  id,
  size = 18,
  className = '',
}: {
  kind?: UiIconKind;
  id?: UiIconKind;
  size?: number;
  className?: string;
}) {
  const iconKind = kind ?? id ?? 'play';
  const [imgFailed, setImgFailed] = useState(false);

  if (!imgFailed) {
    return (
      <img
        src={`${ICON_BASE}${UI_ICON_FILE[iconKind]}${ICON_VER}`}
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`inline-block shrink-0 object-contain select-none pointer-events-none ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {iconKind === 'play' && <polygon points="7,5 19,12 7,19" fill="currentColor" />}
      {iconKind === 'pause' && (
        <>
          <rect x="6.5" y="5" width="4" height="14" fill="currentColor" />
          <rect x="13.5" y="5" width="4" height="14" fill="currentColor" />
        </>
      )}
      {iconKind === 'sound_on' && (
        <>
          <polygon points="4,9 8.5,9 14,5 14,19 8.5,15 4,15" fill="currentColor" />
          <path d="M17 8.5C18.5 10.5 18.5 13.5 17 15.5" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
          <path d="M19.8 6.5C22 9.8 22 14.2 19.8 17.5" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
        </>
      )}
      {iconKind === 'sound_off' && (
        <>
          <polygon points="4,9 8.5,9 14,5 14,19 8.5,15 4,15" fill="currentColor" />
          <path d="M17 9L21 15M21 9L17 15" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
        </>
      )}
      {iconKind === 'codex' && (
        <>
          <polygon points="12,4 20,8 20,19 12,16 4,19 4,8" stroke="currentColor" strokeWidth="2" strokeLinejoin="miter" />
          <line x1="12" y1="4" x2="12" y2="16" stroke="currentColor" strokeWidth="1.9" />
        </>
      )}
      {iconKind === 'dice' && (
        <>
          <polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" stroke="currentColor" strokeWidth="2" />
          <path d="M12 12L20 7.5M12 12L4 7.5M12 12V21" stroke="currentColor" strokeWidth="1.7" />
        </>
      )}
      {iconKind === 'refresh' && (
        <>
          <path d="M19 8A7.5 7.5 0 1 0 19.5 14" stroke="currentColor" strokeWidth="2.1" strokeLinecap="square" />
          <polygon points="19,3.5 20.5,8.5 15.5,8.5" fill="currentColor" />
        </>
      )}
      {iconKind === 'close' && (
        <path d="M6 6L18 18M18 6L6 18" stroke="currentColor" strokeWidth="2.3" strokeLinecap="square" />
      )}
      {iconKind === 'settings' && (
        <>
          <polygon
            points="10.4,2.5 13.6,2.5 14.1,5.4 15.9,6.1 17.7,4.1 19.9,6.3 17.9,8.1 18.6,9.9 21.5,10.4 21.5,13.6 18.6,14.1 17.9,15.9 19.9,17.7 17.7,19.9 15.9,17.9 14.1,18.6 13.6,21.5 10.4,21.5 9.9,18.6 8.1,17.9 6.3,19.9 4.1,17.7 6.1,15.9 5.4,14.1 2.5,13.6 2.5,10.4 5.4,9.9 6.1,8.1 4.1,6.3 6.3,4.1 8.1,6.1 9.9,5.4"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="miter"
          />
          <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2" />
        </>
      )}
      {iconKind === 'check' && (
        <polyline points="4,12 9,17 20,6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" strokeLinejoin="miter" />
      )}
      {iconKind === 'lock' && (
        <>
          <rect x="5" y="11" width="14" height="10" stroke="currentColor" strokeWidth="2" />
          <path d="M8 11V7A4 4 0 0 1 16 7V11" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
          <circle cx="12" cy="16" r="1.5" fill="currentColor" />
        </>
      )}
      {iconKind === 'target' && (
        <>
          <circle cx="12" cy="12" r="7.5" stroke="currentColor" strokeWidth="2" />
          <circle cx="12" cy="12" r="2.5" fill="currentColor" />
          <line x1="12" y1="2" x2="12" y2="5" stroke="currentColor" strokeWidth="2" />
          <line x1="12" y1="19" x2="12" y2="22" stroke="currentColor" strokeWidth="2" />
          <line x1="2" y1="12" x2="5" y2="12" stroke="currentColor" strokeWidth="2" />
          <line x1="19" y1="12" x2="22" y2="12" stroke="currentColor" strokeWidth="2" />
        </>
      )}
      {iconKind === 'filter' && (
        <polygon points="4,5 20,5 14,13 14,19 10,21 10,13" stroke="currentColor" strokeWidth="2" strokeLinejoin="miter" />
      )}
      {iconKind === 'trophy' && (
        <>
          <polygon points="6,4 18,4 16.5,12 12,15 7.5,12" stroke="currentColor" strokeWidth="2" strokeLinejoin="miter" />
          <path d="M6 6.5H3.5V9.5L6.8 10.8M18 6.5H20.5V9.5L17.2 10.8" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="miter" />
          <line x1="12" y1="15" x2="12" y2="19.5" stroke="currentColor" strokeWidth="2" />
          <rect x="7.5" y="19.5" width="9" height="2" fill="currentColor" />
        </>
      )}
      {iconKind === 'star' && (
        <polygon
          points="12,3 14.6,9.2 21,9.7 16.1,14 17.6,20.4 12,17 6.4,20.4 7.9,14 3,9.7 9.4,9.2"
          fill="currentColor"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinejoin="miter"
        />
      )}
      {iconKind === 'tesseract' && (
        <>
          <rect x="4" y="4" width="16" height="16" stroke="currentColor" strokeWidth="2" />
          <rect x="8.5" y="8.5" width="7" height="7" stroke="currentColor" strokeWidth="1.8" />
          <path d="M4 4L8.5 8.5M20 4L15.5 8.5M4 20L8.5 15.5M20 20L15.5 15.5" stroke="currentColor" strokeWidth="1.6" />
        </>
      )}
      {iconKind === 'kill_medal' && (
        <>
          <polygon points="8,3 16,3 14,9 10,9" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="miter" />
          <polygon points="12,9.5 18.5,13 18.5,18.5 12,22 5.5,18.5 5.5,13" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="2" strokeLinejoin="miter" />
          <polygon points="12,12.5 15,15.8 12,19 9,15.8" fill="currentColor" />
        </>
      )}
      {iconKind === 'kill_crown' && (
        <>
          <polygon points="3,17 4.5,7 9,11.5 12,4.5 15,11.5 19.5,7 21,17" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2" strokeLinejoin="miter" />
          <rect x="3.5" y="17" width="17" height="3" fill="currentColor" />
        </>
      )}
    </svg>
  );
}
