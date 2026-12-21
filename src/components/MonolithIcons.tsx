import { useState } from 'react';
import { GAME_VERSION } from '../game/version';
import type { AbilityId, EnemyKind } from '../game/types';
import { AbilityVectorIcon } from './icons/AbilityIcons';

const ICON_BASE = `${import.meta.env.BASE_URL}assets/icons/`;
const ICON_VER = `?v=${GAME_VERSION}`;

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
  return (
    <AbilityVectorIcon
      id={id}
      size={size}
      tone={tone}
      isAwakened={isAwakened}
      detailed={detailed}
      className={className}
    />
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
      {kind === 'cube_fort' && (
        <>
          <rect x="4" y="5" width="24" height="22" fill={mid} stroke={ink} strokeWidth="2" />
          <rect x="4" y="4" width="5" height="24" fill={light} stroke={ink} strokeWidth="1.8" />
          <rect x="23" y="4" width="5" height="24" fill={dark} stroke={ink} strokeWidth="1.8" />
          <rect x="11" y="12" width="10" height="10" fill="#18181B" stroke={ink} strokeWidth="1.8" />
          <rect x="14" y="15" width="4" height="4" fill="#F97316" />
        </>
      )}
      {kind === 'tetra_laser' && (
        <>
          <polygon points="16,2 25,13 7,13" fill={light} stroke={ink} strokeWidth="2" strokeLinejoin="miter" />
          <polygon points="16,18 26,30 6,30" fill={dark} stroke={ink} strokeWidth="2" strokeLinejoin="miter" />
          <circle cx="16" cy="15.5" r="3.2" fill="#EF4444" stroke={ink} strokeWidth="1.5" />
          <circle cx="16" cy="15.5" r="1.1" fill="#FFFFFF" />
        </>
      )}
      {kind === 'torus_healer' && (
        <>
          <circle cx="16" cy="16" r="12" fill="none" stroke={ink} strokeWidth="3.6" />
          <circle cx="16" cy="16" r="12" fill="none" stroke="#34D399" strokeWidth="1.8" />
          <ellipse cx="16" cy="16" rx="8.5" ry="4.5" transform="rotate(-35 16 16)" fill="none" stroke={ink} strokeWidth="3" />
          <ellipse cx="16" cy="16" rx="8.5" ry="4.5" transform="rotate(-35 16 16)" fill="none" stroke="#6EE7B7" strokeWidth="1.4" />
          <ellipse cx="16" cy="16" rx="5.2" ry="2.6" transform="rotate(35 16 16)" fill="none" stroke="#2DD4BF" strokeWidth="1.6" />
          <circle cx="16" cy="16" r="2.1" fill="#A7F3D0" stroke={ink} strokeWidth="1.2" />
        </>
      )}
      {kind === 'octa_summoner' && (
        <>
          <polygon points="16,3 23,16 16,29 9,16" fill={mid} stroke={ink} strokeWidth="2" />
          <polygon points="16,3 9,16 16,16" fill={light} stroke={ink} strokeWidth="1.5" />
          <polygon points="16,29 23,16 16,16" fill={dark} stroke={ink} strokeWidth="1.5" />
          <polygon points="5,8 7.5,11 5,14 2.5,11" fill="#F43F5E" stroke={ink} strokeWidth="1.3" />
          <polygon points="27,8 29.5,11 27,14 24.5,11" fill="#F43F5E" stroke={ink} strokeWidth="1.3" />
          <polygon points="5,18 7.5,21 5,24 2.5,21" fill="#FB7185" stroke={ink} strokeWidth="1.3" />
          <polygon points="27,18 29.5,21 27,24 24.5,21" fill="#FB7185" stroke={ink} strokeWidth="1.3" />
        </>
      )}
      {kind === 'octa_shielder' && (
        <>
          <polygon points="16,2 28,9 28,23 16,30 4,23 4,9" fill="#38BDF8" fillOpacity="0.22" stroke="#0284C7" strokeWidth="1.8" />
          <polygon points="16,6 22,16 16,26 10,16" fill={mid} stroke={ink} strokeWidth="2" />
          <polygon points="16,6 10,16 16,16" fill={light} stroke={ink} strokeWidth="1.4" />
          <rect x="8.5" y="14.5" width="15" height="3" fill="#38BDF8" stroke={ink} strokeWidth="1.4" />
        </>
      )}
      {kind === 'pylon_tesla' && (
        <>
          <polygon points="13,10 19,10 21,29 11,29" fill={mid} stroke={ink} strokeWidth="2" />
          <polygon points="16,10 19,10 21,29 16,29" fill={dark} stroke={ink} strokeWidth="1.5" />
          <ellipse cx="16" cy="14" rx="9" ry="2.4" fill="none" stroke="#EF4444" strokeWidth="2" />
          <ellipse cx="16" cy="9.5" rx="6.5" ry="2" fill="none" stroke="#F87171" strokeWidth="1.8" />
          <polygon points="16,2 18.5,6.5 16,9 13.5,6.5" fill="#FCA5A5" stroke={ink} strokeWidth="1.4" />
        </>
      )}
      {kind === 'pylon_amplifier' && (
        <>
          <rect x="7" y="25" width="18" height="4" fill={dark} stroke={ink} strokeWidth="1.8" />
          <polygon points="11,8 21,8 23,25 9,25" fill={mid} stroke={ink} strokeWidth="2" />
          <polygon points="16,8 21,8 23,25 16,25" fill={dark} stroke={ink} strokeWidth="1.5" />
          <rect x="8" y="15" width="16" height="3" fill="#F59E0B" stroke={ink} strokeWidth="1.5" />
          <polygon points="16,2 20,7.5 16,10 12,7.5" fill="#FBBF24" stroke={ink} strokeWidth="1.6" />
        </>
      )}
      {kind === 'chrono_warden' && (
        <>
          <rect x="7" y="4" width="18" height="3.5" fill="#D4AF37" stroke={ink} strokeWidth="1.7" />
          <rect x="7" y="24.5" width="18" height="3.5" fill="#D4AF37" stroke={ink} strokeWidth="1.7" />
          <polygon points="9,7.5 23,7.5 16,16" fill="#FDE047" stroke={ink} strokeWidth="1.8" />
          <polygon points="16,16 23,24.5 9,24.5" fill="#38BDF8" stroke={ink} strokeWidth="1.8" />
          <circle cx="16" cy="16" r="2.3" fill="#FFFFFF" stroke={ink} strokeWidth="1.2" />
        </>
      )}
      {kind === 'chrono_sniper' && (
        <>
          <polygon points="11,5 21,5 16,16" fill="#0284C7" stroke={ink} strokeWidth="1.8" />
          <polygon points="16,16 21,27 11,27" fill="#1E293B" stroke={ink} strokeWidth="1.8" />
          <circle cx="16" cy="16" r="6.5" fill="none" stroke="#38BDF8" strokeWidth="1.7" strokeDasharray="3 2" />
          <circle cx="16" cy="16" r="2.5" fill="#E0F2FE" stroke={ink} strokeWidth="1.3" />
        </>
      )}
      {kind === 'chrono_lancer' && (
        <>
          <polygon points="16,3 24,13 16,17 8,13" fill="#FACC15" stroke={ink} strokeWidth="1.8" />
          <polygon points="16,15 24,19 16,29 8,19" fill="#B45309" stroke={ink} strokeWidth="1.8" />
          <polygon points="4,13 10,16 4,19" fill="#FDE047" stroke={ink} strokeWidth="1.3" />
          <polygon points="28,13 22,16 28,19" fill="#FDE047" stroke={ink} strokeWidth="1.3" />
        </>
      )}
      {kind === 'chrono_phantom' && (
        <>
          <polygon points="12,5 24,5 18,16" fill="#A855F7" fillOpacity="0.45" stroke="#C084FC" strokeWidth="1.4" />
          <polygon points="8,6 20,6 14,16" fill="#7C3AED" stroke={ink} strokeWidth="1.8" />
          <polygon points="14,16 20,26 8,26" fill="#4C1D95" stroke={ink} strokeWidth="1.8" />
          <circle cx="14" cy="16" r="2.4" fill="#E9D5FF" stroke={ink} strokeWidth="1.2" />
        </>
      )}
      {kind === 'chrono_dialist' && (
        <>
          <circle cx="16" cy="16" r="11.5" fill="#1E293B" stroke="#D4AF37" strokeWidth="2.1" />
          <circle cx="16" cy="16" r="7.5" fill="none" stroke="#38BDF8" strokeWidth="1.3" strokeDasharray="2.5 2" />
          <line x1="16" y1="16" x2="16" y2="8.5" stroke="#FEF08A" strokeWidth="2" strokeLinecap="round" />
          <line x1="16" y1="16" x2="22" y2="18.5" stroke="#38BDF8" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="16" cy="16" r="2.2" fill="#D4AF37" stroke={ink} strokeWidth="1.1" />
        </>
      )}
      {kind === 'chrono_echo' && (
        <>
          <polygon points="13,5 25,5 19,16 25,27 13,27 19,16" fill="#38BDF8" fillOpacity="0.35" stroke="#38BDF8" strokeWidth="1.5" strokeDasharray="2 1.5" />
          <polygon points="7,5 19,5 13,16" fill="#D4AF37" stroke={ink} strokeWidth="1.8" />
          <polygon points="13,16 19,27 7,27" fill="#0E7490" stroke={ink} strokeWidth="1.8" />
          <circle cx="13" cy="16" r="2.1" fill="#FFFFFF" stroke={ink} strokeWidth="1.1" />
        </>
      )}
      {kind === 'chrono_summoner' && (
        <>
          <circle cx="16" cy="16" r="11.5" fill="none" stroke="#F59E0B" strokeWidth="1.6" strokeDasharray="3 2" />
          <polygon points="10,6 22,6 16,16" fill="#D97706" stroke={ink} strokeWidth="1.8" />
          <polygon points="16,16 22,26 10,26" fill="#0284C7" stroke={ink} strokeWidth="1.8" />
          <polygon points="4,13 8,16 4,19" fill="#38BDF8" stroke={ink} strokeWidth="1.2" />
          <polygon points="28,13 24,16 28,19" fill="#38BDF8" stroke={ink} strokeWidth="1.2" />
          <circle cx="16" cy="16" r="2.4" fill="#FEF08A" stroke={ink} strokeWidth="1.2" />
        </>
      )}
      {kind === 'chrono_mini' && (
        <>
          <polygon points="11,8 21,8 16,16" fill="#38BDF8" stroke={ink} strokeWidth="1.7" />
          <polygon points="16,16 21,24 11,24" fill="#D4AF37" stroke={ink} strokeWidth="1.7" />
          <circle cx="16" cy="16" r="1.9" fill="#FFFFFF" stroke={ink} strokeWidth="1.1" />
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
      {kind === 'boss_chronos_sovereign' && (
        <>
          <ellipse cx="16" cy="16" rx="13" ry="6" transform="rotate(-18 16 16)" fill="none" stroke="#D4AF37" strokeWidth="1.9" />
          <rect x="6" y="3" width="20" height="3.5" fill="#D4AF37" stroke={ink} strokeWidth="1.8" />
          <rect x="6" y="25.5" width="20" height="3.5" fill="#D4AF37" stroke={ink} strokeWidth="1.8" />
          <polygon points="8,6.5 24,6.5 16,16" fill="#FACC15" stroke={ink} strokeWidth="1.9" />
          <polygon points="16,16 24,25.5 8,25.5" fill="#0284C7" stroke={ink} strokeWidth="1.9" />
          <circle cx="16" cy="16" r="2.8" fill="#FFFFFF" stroke={ink} strokeWidth="1.4" />
        </>
      )}
      {kind === 'boss_paradox_astrolabe' && (
        <>
          <circle cx="16" cy="16" r="12.5" fill="none" stroke="#D4AF37" strokeWidth="2.1" />
          <ellipse cx="16" cy="16" rx="11.5" ry="5" transform="rotate(35 16 16)" fill="none" stroke="#38BDF8" strokeWidth="1.8" />
          <ellipse cx="16" cy="16" rx="11.5" ry="5" transform="rotate(-35 16 16)" fill="none" stroke="#C084FC" strokeWidth="1.8" />
          <polygon points="16,9 22,16 16,23 10,16" fill="#FACC15" stroke={ink} strokeWidth="1.8" />
          <circle cx="16" cy="16" r="2.6" fill="#0E0E10" stroke="#FFFFFF" strokeWidth="1.2" />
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
