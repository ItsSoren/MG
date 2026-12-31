import { AnimatePresence, motion } from 'motion/react';
import { Check, Compass, Eye, Lock, Play } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { localizeEnemyCatalogEntry } from '../game/catalog';
import type { Language, TranslationKey } from '../game/i18n';
import { SPAWN_ARENAS, getLocalizedArenaDef, getUnlockKey, type SpawnArenaDef } from '../game/progression';
import { gameAudio } from '../game/sound';
import type { PlayerProgressionStore, SpawnArenaId } from '../game/types';
import { ChromeTiltButton } from './ChromeTiltCard';
import { ArenaEmblemIcon } from './MissionGlyphs';
import { UiIcon } from './MonolithIcons';
import { NotifyBadge, ScrollArea } from './ScrollArea';

export function ArenaPreviewGlyph({
  arenaId,
  accentCss,
  locked = false,
  compact = false,
  size,
}: {
  arenaId: SpawnArenaId;
  accentCss: string;
  locked?: boolean;
  compact?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}) {
  const resolved = size ?? (compact ? 'sm' : 'md');
  const w = resolved === 'xs' ? 28 : resolved === 'sm' ? 38 : resolved === 'lg' ? 56 : 44;
  const h = resolved === 'xs' ? 28 : resolved === 'sm' ? 38 : resolved === 'lg' ? 56 : 44;
  const iconSize = resolved === 'xs' ? 22 : resolved === 'sm' ? 30 : resolved === 'lg' ? 46 : 36;
  return (
    <div
      style={{ width: w, height: h, backgroundColor: `${accentCss}14` }}
      className={`relative shrink-0 border-2 border-[#0E0E10] overflow-hidden flex items-center justify-center ${
        locked ? 'grayscale opacity-75' : ''
      }`}
    >
      <ArenaEmblemIcon arenaId={arenaId} size={iconSize} />
      {locked && (
        <span className="absolute inset-0 bg-[#0E0E10]/50 flex items-center justify-center text-[#FFFFFF]">
          <Lock size={resolved === 'xs' ? 10 : resolved === 'sm' ? 12 : 14} strokeWidth={2.5} />
        </span>
      )}
    </div>
  );
}

function ArenaTopologyStage({
  arena,
  unlocked,
  lang,
}: {
  arena: SpawnArenaDef;
  unlocked: boolean;
  lang: Language;
}) {
  const localizedArena = getLocalizedArenaDef(arena.id, lang);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gid = (name: string) => `mg_st_${uid}_${name}`;
  return (
    <div
      className={`relative w-full h-[112px] sm:h-[164px] border-[2.5px] border-[#0E0E10] overflow-hidden ${
        unlocked ? '' : 'grayscale-[0.7]'
      }`}
    >
      <svg
        viewBox="0 0 460 180"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        aria-hidden="true"
      >
        {/* 1. Royaume des Cubes — Exact matte-clay orthogonal ashlar grid (#E4E5E8 / #8F94A0 / #737885 / #2563EB) */}
        {arena.id === 'base' && (
          <>
            <defs>
              <linearGradient id={gid('cbSky')} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#DADCE0" />
                <stop offset="100%" stopColor="#E4E5E8" />
              </linearGradient>
              <linearGradient id={gid('cbFog')} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#DADCE0" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#DADCE0" stopOpacity="0" />
              </linearGradient>
            </defs>
            <rect width="460" height="180" fill={`url(#${gid('cbSky')})`} />
            {/* Isometric orthogonal ashlar grid floor matching grid_slabs */}
            <g stroke="#8F94A0" strokeOpacity="0.48" strokeWidth="1.05">
              <path d="M-20 150 L260 10 M30 185 L350 25 M100 195 L420 35 M170 205 L490 45 M240 215 L540 65 M-40 115 L190 0 M-60 80 L110 -5" />
              <path d="M20 45 L330 200 M90 25 L410 185 M160 10 L480 170 M230 -5 L530 145 M-50 80 L250 230 M-70 115 L180 240 M300 -15 L550 110" />
            </g>
            {/* Long architectural contact shadows */}
            <g fill="#0E0E10" fillOpacity="0.14">
              <polygon points="78,94 114,76 154,96 118,114" />
              <polygon points="200,118 258,89 312,116 254,145" />
              <polygon points="342,108 378,90 412,107 376,125" />
              <polygon points="122,150 154,134 186,150 154,166" />
            </g>
            {/* Background stepped plinth */}
            <g transform="translate(88,44)">
              <polygon points="26,0 52,13 26,26 0,13" fill="#F4F5F7" stroke="#0E0E10" strokeWidth="1.6" strokeLinejoin="round" />
              <polygon points="0,13 26,26 26,52 0,39" fill="#9EA3AE" stroke="#0E0E10" strokeWidth="1.6" strokeLinejoin="round" />
              <polygon points="26,26 52,13 52,39 26,52" fill="#737885" stroke="#0E0E10" strokeWidth="1.6" strokeLinejoin="round" />
            </g>
            {/* Right stepped cube monolith */}
            <g transform="translate(338,60)">
              <polygon points="24,0 48,12 24,24 0,12" fill="#F8FAFC" stroke="#0E0E10" strokeWidth="1.6" strokeLinejoin="round" />
              <polygon points="0,12 24,24 24,48 0,36" fill="#A1A6B1" stroke="#0E0E10" strokeWidth="1.6" strokeLinejoin="round" />
              <polygon points="24,24 48,12 48,36 24,48" fill="#686D7A" stroke="#0E0E10" strokeWidth="1.6" strokeLinejoin="round" />
              <polygon points="24,5 36,11 24,17 12,11" fill="#2563EB" fillOpacity="0.88" stroke="#0E0E10" strokeWidth="1" />
            </g>
            {/* Center heroic stepped double-cube dais */}
            <g transform="translate(184,48)">
              <polygon points="46,0 92,23 46,46 0,23" fill="#FFFFFF" stroke="#0E0E10" strokeWidth="2" strokeLinejoin="round" />
              <polygon points="0,23 46,46 46,72 0,49" fill="#9EA4B0" stroke="#0E0E10" strokeWidth="2" strokeLinejoin="round" />
              <polygon points="46,46 92,23 92,49 46,72" fill="#656B78" stroke="#0E0E10" strokeWidth="2" strokeLinejoin="round" />
              {/* Upper cube turret with cobalt frame */}
              <g transform="translate(22,-18)">
                <polygon points="24,0 48,12 24,24 0,12" fill="#DBEAFE" stroke="#0E0E10" strokeWidth="1.9" strokeLinejoin="round" />
                <polygon points="0,12 24,24 24,42 0,30" fill="#3B82F6" stroke="#0E0E10" strokeWidth="1.9" strokeLinejoin="round" />
                <polygon points="24,24 48,12 48,30 24,42" fill="#1D4ED8" stroke="#0E0E10" strokeWidth="1.9" strokeLinejoin="round" />
                <polygon points="24,4 35,9.5 24,15 13,9.5" fill="#EFF6FF" stroke="#0E0E10" strokeWidth="1.1" />
              </g>
            </g>
            {/* Foreground mini cube block + hollow tesseract marker */}
            <g transform="translate(124,116)">
              <polygon points="18,0 36,9 18,18 0,9" fill="#F1F5F9" stroke="#0E0E10" strokeWidth="1.5" strokeLinejoin="round" />
              <polygon points="0,9 18,18 18,34 0,25" fill="#8F94A0" stroke="#0E0E10" strokeWidth="1.5" strokeLinejoin="round" />
              <polygon points="18,18 36,9 36,25 18,34" fill="#5E6370" stroke="#0E0E10" strokeWidth="1.5" strokeLinejoin="round" />
            </g>
            {/* Subtle Player 4D Tesseract silhouette for scale */}
            <g transform="translate(230,136)">
              <rect x="-8" y="-8" width="16" height="16" fill="none" stroke="#0E0E10" strokeWidth="2.1" />
              <rect x="-3.5" y="-3.5" width="7" height="7" fill="#60A5FA" stroke="#0E0E10" strokeWidth="1.2" />
              <path d="M-8 -8 L-3.5 -3.5 M8 -8 L3.5 -3.5 M-8 8 L-3.5 3.5 M8 8 L3.5 3.5" stroke="#0E0E10" strokeWidth="1.2" />
            </g>
            <rect width="460" height="42" fill={`url(#${gid('cbFog')})`} />
          </>
        )}

        {/* 2. Cité des Tétraèdres — Exact sandstone hex mosaic (#E5DAC2 / #B09B75 / #9C8662 / #D97706) */}
        {arena.id === 'fog_desert' && (
          <>
            <defs>
              <linearGradient id={gid('tdSky')} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#DFD1B4" />
                <stop offset="100%" stopColor="#E5DAC2" />
              </linearGradient>
              <linearGradient id={gid('tdMist')} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#DFD1B4" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#E5DAC2" stopOpacity="0" />
              </linearGradient>
            </defs>
            <rect width="460" height="180" fill={`url(#${gid('tdSky')})`} />
            {/* Hex mosaic floor subtle seams */}
            <g stroke="#B09B75" strokeOpacity="0.45" strokeWidth="1.1" fill="none">
              <path d="M-10 112 L55 96 L120 112 L185 96 L250 112 L315 96 L380 112 L445 96 L480 105" />
              <path d="M-10 144 L55 128 L120 144 L185 128 L250 144 L315 128 L380 144 L445 128 L480 137" />
              <path d="M55 96 L55 128 M120 112 L120 144 M185 96 L185 128 M250 112 L250 144 M315 96 L315 128 M380 112 L380 144" />
            </g>
            {/* Long golden directional pyramid shadows */}
            <g fill="#78350F" fillOpacity="0.14">
              <polygon points="94,132 142,132 186,154 114,154" />
              <polygon points="230,136 286,136 338,162 256,162" />
              <polygon points="344,126 384,126 422,146 362,146" />
            </g>
            {/* Distant pyramids in warm mist */}
            <g opacity="0.62">
              <polygon points="56,98 84,48 112,98" fill="#D4C29E" stroke="#78350F" strokeWidth="1.2" />
              <polygon points="84,48 112,98 84,98" fill="#9C8662" />
              <polygon points="374,94 402,42 430,94" fill="#D4C29E" stroke="#78350F" strokeWidth="1.2" />
              <polygon points="402,42 430,94 402,94" fill="#9C8662" />
            </g>
            {/* Left solid obelisk pyramid */}
            <g>
              <polygon points="74,134 108,58 142,134" fill="#EFE4CC" stroke="#0E0E10" strokeWidth="1.8" strokeLinejoin="round" />
              <polygon points="108,58 142,134 108,134" fill="#9C8662" stroke="#0E0E10" strokeWidth="1.4" strokeLinejoin="round" />
              <polygon points="91,96 125,96 129,104 87,104" fill="#D97706" stroke="#0E0E10" strokeWidth="1.1" />
            </g>
            {/* Right pyramid */}
            <g>
              <polygon points="324,128 354,66 384,128" fill="#EFE4CC" stroke="#0E0E10" strokeWidth="1.8" strokeLinejoin="round" />
              <polygon points="354,66 384,128 354,128" fill="#8C7654" stroke="#0E0E10" strokeWidth="1.4" strokeLinejoin="round" />
            </g>
            {/* Central monumental tetrahedron spire */}
            <g>
              <polygon points="182,138 230,28 278,138" fill="#FBF4E4" stroke="#0E0E10" strokeWidth="2.2" strokeLinejoin="round" />
              <polygon points="230,28 278,138 230,138" fill="#B45309" stroke="#0E0E10" strokeWidth="1.8" strokeLinejoin="round" />
              <polygon points="230,28 208,90 230,138" fill="#FFFFFF" opacity="0.34" />
              <polygon points="203,92 257,92 262,102 198,102" fill="#F59E0B" stroke="#0E0E10" strokeWidth="1.3" />
              <polygon points="230,44 240,68 220,68" fill="#FBBF24" stroke="#0E0E10" strokeWidth="1.2" />
            </g>
            {/* Floating hover tetrahedron shards */}
            <polygon points="154,58 164,78 144,78" fill="#F59E0B" stroke="#0E0E10" strokeWidth="1.3" />
            <polygon points="300,52 310,70 290,70" fill="#FBBF24" stroke="#0E0E10" strokeWidth="1.3" />
            {/* Soft golden low mist ribbon */}
            <rect width="460" height="44" fill={`url(#${gid('tdMist')})`} />
            <path d="M-10 148 Q115 130 235 148 T470 140 L470 180 L-10 180 Z" fill="#E5DAC2" fillOpacity="0.45" />
          </>
        )}

        {/* 3. Arène des Tores — Exact indigo nocturnal ring sanctuary (#262D42 / #161C2C / #52618C / #6366F1) */}
        {arena.id === 'abyss' && (
          <>
            <defs>
              <radialGradient id={gid('abGlow')} cx="50%" cy="56%" r="52%">
                <stop offset="0%" stopColor="#6366F1" stopOpacity="0.38" />
                <stop offset="55%" stopColor="#262D42" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#161C2C" />
              </radialGradient>
            </defs>
            <rect width="460" height="180" fill="#161C2C" />
            <rect width="460" height="180" fill={`url(#${gid('abGlow')})`} />
            {/* Perspective concentric sanctuary rings */}
            <g fill="none" stroke="#52618C">
              <ellipse cx="230" cy="112" rx="220" ry="68" strokeWidth="1.4" strokeOpacity="0.45" />
              <ellipse cx="230" cy="112" rx="164" ry="50" strokeWidth="1.6" strokeOpacity="0.62" />
              <ellipse cx="230" cy="112" rx="108" ry="33" strokeWidth="1.8" strokeOpacity="0.78" />
              <ellipse cx="230" cy="112" rx="58" ry="18" stroke="#818CF8" strokeWidth="2" strokeOpacity="0.9" />
            </g>
            {/* Broken side torus arches rising from the floor */}
            <g transform="translate(88,100) rotate(-14)">
              <path d="M-38 22 A38 46 0 0 1 38 22" fill="none" stroke="#0E0E10" strokeWidth="15" strokeLinecap="round" />
              <path d="M-38 22 A38 46 0 0 1 38 22" fill="none" stroke="#3B4664" strokeWidth="10" strokeLinecap="round" />
              <path d="M-38 22 A38 46 0 0 1 32 4" fill="none" stroke="#818CF8" strokeWidth="2.5" strokeLinecap="round" />
            </g>
            <g transform="translate(372,102) rotate(14)">
              <path d="M-36 22 A36 44 0 0 1 36 22" fill="none" stroke="#0E0E10" strokeWidth="15" strokeLinecap="round" />
              <path d="M-36 22 A36 44 0 0 1 36 22" fill="none" stroke="#3B4664" strokeWidth="10" strokeLinecap="round" />
              <path d="M-30 4 A36 44 0 0 1 36 22" fill="none" stroke="#6366F1" strokeWidth="2.5" strokeLinecap="round" />
            </g>
            {/* Central floating monumental torus gate */}
            <g transform="translate(230,84)">
              <ellipse cx="0" cy="0" rx="52" ry="28" fill="none" stroke="#0E0E10" strokeWidth="17" />
              <ellipse cx="0" cy="0" rx="52" ry="28" fill="none" stroke="#4F46E5" strokeWidth="11" />
              <ellipse cx="0" cy="0" rx="52" ry="28" fill="none" stroke="#C7D2FE" strokeWidth="2" />
              {/* Inner glowing ring & core */}
              <ellipse cx="0" cy="0" rx="28" ry="15" transform="rotate(-18)" fill="none" stroke="#A5B4FC" strokeWidth="2.4" strokeDasharray="6 4" />
              <polygon points="0,-16 10,0 0,16 -10,0" fill="#818CF8" stroke="#0E0E10" strokeWidth="1.8" />
              <polygon points="0,-16 10,0 0,0" fill="#EEF2FF" />
              <circle cx="0" cy="0" r="3" fill="#FFFFFF" />
            </g>
          </>
        )}

        {/* 4. Citadelle des Octaèdres — Exact sage-ivory plateaus + deep void rifts (#D4DFDA / #059669 / #0E121A) */}
        {arena.id === 'colossal_island' && (
          <>
            <defs>
              <linearGradient id={gid('ocMist')} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#C1D0CA" />
                <stop offset="100%" stopColor="#D4DFDA" />
              </linearGradient>
            </defs>
            {/* Deep chasm void background with light upper horizon mist */}
            <rect width="460" height="180" fill="#111820" />
            <rect width="460" height="72" fill={`url(#${gid('ocMist')})`} fillOpacity="0.95" />
            <polygon points="0,72 460,72 460,92 0,92" fill="#C1D0CA" fillOpacity="0.24" />
            {/* Left floating fractured plateau */}
            <g>
              <polygon points="10,98 78,76 138,104 72,134" fill="#D4DFDA" stroke="#0E0E10" strokeWidth="2" strokeLinejoin="round" />
              <polygon points="10,98 72,134 72,162 10,126" fill="#7A8D85" stroke="#0E0E10" strokeWidth="1.8" strokeLinejoin="round" />
              <polygon points="72,134 138,104 138,132 72,162" fill="#566A62" stroke="#0E0E10" strokeWidth="1.8" strokeLinejoin="round" />
              <polygon points="62,56 76,78 62,100 48,78" fill="#10B981" stroke="#0E0E10" strokeWidth="1.6" />
              <polygon points="62,56 76,78 62,78" fill="#A7F3D0" />
            </g>
            {/* Right floating plateau */}
            <g>
              <polygon points="322,104 390,78 450,104 384,138" fill="#D4DFDA" stroke="#0E0E10" strokeWidth="2" strokeLinejoin="round" />
              <polygon points="322,104 384,138 384,166 322,132" fill="#7A8D85" stroke="#0E0E10" strokeWidth="1.8" strokeLinejoin="round" />
              <polygon points="384,138 450,104 450,132 384,166" fill="#566A62" stroke="#0E0E10" strokeWidth="1.8" strokeLinejoin="round" />
              <polygon points="396,58 410,80 396,102 382,80" fill="#059669" stroke="#0E0E10" strokeWidth="1.6" />
              <polygon points="396,58 410,80 396,80" fill="#6EE7B7" />
            </g>
            {/* Hero central suspended citadel island with sharp void chasms on sides */}
            <g>
              <polygon points="130,118 230,74 330,118 230,162" fill="#DDE7E2" stroke="#0E0E10" strokeWidth="2.2" strokeLinejoin="round" />
              {/* Subtle hex paving lines */}
              <path d="M168 118 L230 90 L292 118 L230 146 Z" fill="none" stroke="#7A8D85" strokeWidth="1.2" strokeOpacity="0.65" />
              <polygon points="130,118 230,162 230,180 130,144" fill="#6F827A" stroke="#0E0E10" strokeWidth="1.8" strokeLinejoin="round" />
              <polygon points="230,162 330,118 330,144 230,180" fill="#465750" stroke="#0E0E10" strokeWidth="1.8" strokeLinejoin="round" />
              {/* Hero central octahedron crystal */}
              <polygon points="230,22 262,74 230,126 198,74" fill="#10B981" stroke="#0E0E10" strokeWidth="2.3" strokeLinejoin="round" />
              <polygon points="230,22 262,74 230,74" fill="#A7F3D0" stroke="#0E0E10" strokeWidth="1.2" />
              <polygon points="230,22 198,74 230,74" fill="#6EE7B7" stroke="#0E0E10" strokeWidth="1.2" />
              <polygon points="230,74 262,74 230,126" fill="#047857" stroke="#0E0E10" strokeWidth="1.2" />
              <polygon points="230,74 198,74 230,126" fill="#065F46" stroke="#0E0E10" strokeWidth="1.2" />
              <circle cx="230" cy="74" r="4" fill="#FFFFFF" stroke="#0E0E10" strokeWidth="1.2" />
            </g>
            {/* Hovering emerald shards across chasm */}
            <polygon points="160,64 166,76 160,88 154,76" fill="#34D399" stroke="#0E0E10" strokeWidth="1.2" />
            <polygon points="300,60 306,72 300,84 294,72" fill="#34D399" stroke="#0E0E10" strokeWidth="1.2" />
          </>
        )}

        {/* 5. Les Pylônes — Exact slate monolith fortress (#CCCFD6 / #525662 / #E11D48) */}
        {arena.id === 'columns_zone' && (
          <>
            <defs>
              <linearGradient id={gid('pySky')} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#C3C7D0" />
                <stop offset="100%" stopColor="#CCCFD6" />
              </linearGradient>
              <linearGradient id={gid('pyMist')} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#C3C7D0" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#C3C7D0" stopOpacity="0" />
              </linearGradient>
            </defs>
            <rect width="460" height="180" fill={`url(#${gid('pySky')})`} />
            {/* Strata plate floor seams */}
            <g stroke="#7E8390" strokeOpacity="0.45" strokeWidth="1.2">
              <path d="M0 120 H460 M0 144 H460 M0 166 H460" />
              <path d="M60 120 L20 180 M145 120 L125 180 M230 120 L230 180 M315 120 L335 180 M400 120 L440 180" />
            </g>
            {/* Long dramatic diagonal pylon shadows */}
            <g fill="#0E0E10" fillOpacity="0.16">
              <polygon points="56,144 92,144 152,180 100,180" />
              <polygon points="128,148 172,148 232,180 174,180" />
              <polygon points="206,154 256,154 316,180 250,180" />
              <polygon points="292,148 334,148 394,180 340,180" />
              <polygon points="366,144 402,144 456,180 410,180" />
            </g>
            {/* Left outer pylon */}
            <g>
              <polygon points="52,48 72,38 92,48 72,58" fill="#F1F5F9" stroke="#0E0E10" strokeWidth="1.8" strokeLinejoin="round" />
              <polygon points="52,48 72,58 72,146 52,136" fill="#AEB3BF" stroke="#0E0E10" strokeWidth="1.8" strokeLinejoin="round" />
              <polygon points="72,58 92,48 92,136 72,146" fill="#525662" stroke="#0E0E10" strokeWidth="1.8" strokeLinejoin="round" />
            </g>
            {/* Left inner tall pylon */}
            <g>
              <polygon points="124,28 148,16 172,28 148,40" fill="#F8FAFC" stroke="#0E0E10" strokeWidth="1.9" strokeLinejoin="round" />
              <polygon points="124,28 148,40 148,150 124,138" fill="#BAC0CC" stroke="#0E0E10" strokeWidth="1.9" strokeLinejoin="round" />
              <polygon points="148,40 172,28 172,138 148,150" fill="#4B505C" stroke="#0E0E10" strokeWidth="1.9" strokeLinejoin="round" />
              <polygon points="131,66 141,71 141,116 131,111" fill="#F43F5E" stroke="#0E0E10" strokeWidth="1.1" />
            </g>
            {/* Right inner tall pylon */}
            <g>
              <polygon points="288,28 312,16 336,28 312,40" fill="#F8FAFC" stroke="#0E0E10" strokeWidth="1.9" strokeLinejoin="round" />
              <polygon points="288,28 312,40 312,150 288,138" fill="#BAC0CC" stroke="#0E0E10" strokeWidth="1.9" strokeLinejoin="round" />
              <polygon points="312,40 336,28 336,138 312,150" fill="#4B505C" stroke="#0E0E10" strokeWidth="1.9" strokeLinejoin="round" />
              <polygon points="319,71 329,66 329,111 319,116" fill="#E11D48" stroke="#0E0E10" strokeWidth="1.1" />
            </g>
            {/* Right outer pylon */}
            <g>
              <polygon points="368,48 388,38 408,48 388,58" fill="#F1F5F9" stroke="#0E0E10" strokeWidth="1.8" strokeLinejoin="round" />
              <polygon points="368,48 388,58 388,146 368,136" fill="#AEB3BF" stroke="#0E0E10" strokeWidth="1.8" strokeLinejoin="round" />
              <polygon points="388,58 408,48 408,136 388,146" fill="#525662" stroke="#0E0E10" strokeWidth="1.8" strokeLinejoin="round" />
            </g>
            {/* Hero central monumental monolith pylon */}
            <g>
              <polygon points="200,14 230,0 260,14 230,28" fill="#FFFFFF" stroke="#0E0E10" strokeWidth="2.1" strokeLinejoin="round" />
              <polygon points="200,14 230,28 230,158 200,144" fill="#CBD5E1" stroke="#0E0E10" strokeWidth="2.1" strokeLinejoin="round" />
              <polygon points="230,28 260,14 260,144 230,158" fill="#3F4450" stroke="#0E0E10" strokeWidth="2.1" strokeLinejoin="round" />
              {/* Glowing crimson X-Ray core channel */}
              <polygon points="210,48 222,54 222,126 210,120" fill="#E11D48" stroke="#0E0E10" strokeWidth="1.3" />
              <polygon points="238,54 250,48 250,120 238,126" fill="#9F1239" stroke="#0E0E10" strokeWidth="1.3" />
              <circle cx="230" cy="14" r="3.4" fill="#E11D48" stroke="#FFFFFF" strokeWidth="1.2" />
            </g>
            <rect width="460" height="28" fill={`url(#${gid('pyMist')})`} />
          </>
        )}

        {/* 6. Les Sabliers — Astrolabe & Monumental Hourglass Sanctum (#202536 / #D4AF37 / #38BDF8) */}
        {arena.id === 'hourglass_sanctum' && (
          <>
            <defs>
              <linearGradient id={gid('hgSky')} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#141929" />
                <stop offset="55%" stopColor="#202536" />
                <stop offset="100%" stopColor="#2A3147" />
              </linearGradient>
              <radialGradient id={gid('hgGlow')} cx="50%" cy="46%" r="44%">
                <stop offset="0%" stopColor="#D4AF37" stopOpacity="0.34" />
                <stop offset="55%" stopColor="#38BDF8" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#141929" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={gid('hgGold')} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="50%" stopColor="#D4AF37" />
                <stop offset="100%" stopColor="#92400E" />
              </linearGradient>
            </defs>
            <rect width="460" height="180" fill={`url(#${gid('hgSky')})`} />
            <rect width="460" height="180" fill={`url(#${gid('hgGlow')})`} />
            {/* Perspective geometric astrolabe & 12-hour sundial engraved floor */}
            <g stroke="#D4AF37" strokeOpacity="0.38" fill="none">
              <ellipse cx="230" cy="142" rx="188" ry="44" strokeWidth="1.6" />
              <ellipse cx="230" cy="142" rx="134" ry="30" strokeWidth="1.3" strokeDasharray="6 4" />
              <ellipse cx="230" cy="142" rx="76" ry="17" strokeWidth="1.4" stroke="#38BDF8" strokeOpacity="0.5" />
              <line x1="42" y1="142" x2="418" y2="142" strokeWidth="1" />
              <line x1="230" y1="98" x2="230" y2="180" strokeWidth="1" />
              <line x1="98" y1="112" x2="362" y2="172" strokeWidth="0.9" />
              <line x1="362" y1="112" x2="98" y2="172" strokeWidth="0.9" />
            </g>
            {/* Floating brass astrolabe arcs in sky */}
            <g stroke="#D4AF37" fill="none" strokeOpacity="0.62">
              <ellipse cx="230" cy="84" rx="112" ry="26" transform="rotate(-12 230 84)" strokeWidth="2.2" />
              <ellipse cx="230" cy="84" rx="88" ry="18" transform="rotate(14 230 84)" stroke="#38BDF8" strokeWidth="1.6" strokeDasharray="8 5" />
            </g>
            {/* Flanking Guardian hourglass monoliths */}
            <g transform="translate(86,62)">
              <polygon points="0,4 30,4 15,34" fill="#334155" stroke="#0E0E10" strokeWidth="1.7" />
              <polygon points="15,34 30,64 0,64" fill="#1E293B" stroke="#0E0E10" strokeWidth="1.7" />
              <rect x="-4" y="0" width="38" height="6" fill={`url(#${gid('hgGold')})`} stroke="#0E0E10" strokeWidth="1.4" />
              <rect x="-4" y="62" width="38" height="6" fill={`url(#${gid('hgGold')})`} stroke="#0E0E10" strokeWidth="1.4" />
              <polygon points="7,12 23,12 15,28" fill="#FDE047" opacity="0.85" />
              <circle cx="15" cy="34" r="3" fill="#38BDF8" />
            </g>
            <g transform="translate(344,62)">
              <polygon points="0,4 30,4 15,34" fill="#334155" stroke="#0E0E10" strokeWidth="1.7" />
              <polygon points="15,34 30,64 0,64" fill="#1E293B" stroke="#0E0E10" strokeWidth="1.7" />
              <rect x="-4" y="0" width="38" height="6" fill={`url(#${gid('hgGold')})`} stroke="#0E0E10" strokeWidth="1.4" />
              <rect x="-4" y="62" width="38" height="6" fill={`url(#${gid('hgGold')})`} stroke="#0E0E10" strokeWidth="1.4" />
              <polygon points="7,12 23,12 15,28" fill="#38BDF8" opacity="0.85" />
              <circle cx="15" cy="34" r="3" fill="#FACC15" />
            </g>
            {/* Hero central Sovereign Hourglass monument */}
            <g transform="translate(194,20)">
              {/* Side brass pillars */}
              <rect x="2" y="10" width="5" height="106" fill={`url(#${gid('hgGold')})`} stroke="#0E0E10" strokeWidth="1.5" />
              <rect x="65" y="10" width="5" height="106" fill={`url(#${gid('hgGold')})`} stroke="#0E0E10" strokeWidth="1.5" />
              {/* Crystal hourglass bulbs */}
              <polygon points="10,12 62,12 36,63" fill="#0F172A" stroke="#D4AF37" strokeWidth="2.1" strokeLinejoin="round" />
              <polygon points="36,63 62,114 10,114" fill="#0F172A" stroke="#D4AF37" strokeWidth="2.1" strokeLinejoin="round" />
              {/* Luminous golden & temporal-cyan sand */}
              <polygon points="18,22 54,22 36,56" fill="#FACC15" fillOpacity="0.88" />
              <polygon points="36,78 52,110 20,110" fill="#38BDF8" fillOpacity="0.86" />
              <line x1="36" y1="56" x2="36" y2="86" stroke="#FEF08A" strokeWidth="2.2" />
              {/* Gilded crown & plinth */}
              <rect x="-2" y="4" width="76" height="9" fill={`url(#${gid('hgGold')})`} stroke="#0E0E10" strokeWidth="1.9" />
              <rect x="-2" y="113" width="76" height="9" fill={`url(#${gid('hgGold')})`} stroke="#0E0E10" strokeWidth="1.9" />
              <circle cx="36" cy="63" r="4.5" fill="#FFFFFF" stroke="#0E0E10" strokeWidth="1.4" />
            </g>
            {/* Luminous suspended sand motes */}
            <g fill="#FEF08A" opacity="0.85">
              <circle cx="144" cy="44" r="2.1" />
              <circle cx="168" cy="96" r="1.6" />
              <circle cx="294" cy="48" r="2.2" />
              <circle cx="318" cy="104" r="1.7" />
              <circle cx="230" cy="14" r="2" fill="#38BDF8" />
            </g>
          </>
        )}
      </svg>

      <div className="absolute inset-x-0 top-0 p-2 flex items-center justify-between gap-2 pointer-events-none">
        <span className="px-2 py-0.5 bg-[#0E0E10]/90 text-[#FFFFFF] text-[10px] font-mono font-extrabold tracking-wider">
          0{arena.arenaIndex + 1} / 0{SPAWN_ARENAS.length}
        </span>
        <span className="px-2 py-0.5 border border-[#0E0E10] bg-[#FFFFFF]/95 text-[#0E0E10] text-[10px] font-mono font-extrabold tabular-nums">
          {localizedArena.difficultyBadge}
        </span>
      </div>
    </div>
  );
}

interface ArenaSelectorModalProps {
  progression: PlayerProgressionStore;
  accountLevel?: number;
  unseenKeys: Set<string>;
  lang: Language;
  t: (key: TranslationKey) => string;
  onSelectArena: (arenaId: SpawnArenaId) => void;
  onAcknowledgeKeys: (keys: string[]) => void;
  onLaunchArena?: () => void;
  onClose: () => void;
}

const ARENA_ATMOSPHERE_FLAVOR: Record<SpawnArenaId, { fr: string; en: string }> = {
  base: { fr: 'Visibilité 100% · Gravité stable', en: '100% Visibility · Stable gravity' },
  fog_desert: { fr: 'Brume dorée légère · Vents porteurs', en: 'Golden mist · Tailwind currents' },
  abyss: { fr: 'Pénombre lumineuse · Résonance annulaire', en: 'Twilight aura · Annular resonance' },
  colossal_island: { fr: 'Sol fracturé · Flux prismatique', en: 'Fractured ground · Prismatic flux' },
  columns_zone: { fr: 'Rayons-X actifs · Résonance d’ondes', en: 'Active X-Ray · Shockwave resonance' },
  hourglass_sanctum: { fr: '100 % Élite (3–5 actifs) · Pouvoirs modulaires', en: '100% Elite (3–5 active) · Modular powers' },
};

function isLightAccent(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.45;
}

export function ArenaSelectorModal({
  progression,
  accountLevel,
  unseenKeys,
  lang,
  t,
  onSelectArena,
  onAcknowledgeKeys,
  onLaunchArena,
  onClose,
}: ArenaSelectorModalProps) {
  const effectiveLevel = accountLevel ?? progression.level;
  const [inspectedId, setInspectedId] = useState<SpawnArenaId>(progression.selectedArena);
  const [peek3D, setPeek3D] = useState(false);

  const inspected = useMemo(
    () => SPAWN_ARENAS.find((a) => a.id === inspectedId) ?? SPAWN_ARENAS[0],
    [inspectedId]
  );
  const inspectedLoc = useMemo(
    () => getLocalizedArenaDef(inspected.id, lang),
    [inspected.id, lang]
  );
  const inspectedLightAccent = isLightAccent(inspected.accentCss);
  const unlocked = effectiveLevel >= inspected.unlockLevel;
  const active = progression.selectedArena === inspected.id;

  const handleInspect = (arena: SpawnArenaDef) => {
    setInspectedId(arena.id);
    const key = getUnlockKey('arena', arena.id);
    if (effectiveLevel >= arena.unlockLevel) {
      gameAudio.playUiSelect();
      onSelectArena(arena.id);
      onAcknowledgeKeys([key]);
    } else {
      gameAudio.playUiClick();
    }
  };

  return (
    <motion.div
      key="arena-atlas-backdrop"
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className={`fixed inset-0 z-40 flex items-end sm:items-center justify-center ${
        peek3D ? 'bg-transparent pointer-events-none' : 'bg-[#0E0E10]/25'
      } safe-modal-backdrop`}
      role="dialog"
      aria-modal="true"
      aria-label={t('arenaAtlasTitle')}
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, y: 18, scale: 0.975 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.98 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className={`pointer-events-auto w-full ${
          peek3D ? 'max-w-lg' : 'max-w-4xl max-h-[92dvh] sm:max-h-[86dvh]'
        } flex flex-col bg-[#F7F7F5] text-[#0E0E10] border-[3px] border-[#0E0E10] chromatic-plinth overflow-hidden`}
      >
        <div className="h-1.5 w-full bg-[#0E0E10] shrink-0" />

        {/* Header */}
        <header className="px-3.5 sm:px-6 py-2.5 sm:py-3.5 border-b-[2.5px] border-[#0E0E10] bg-[#ECECE8] flex items-center justify-between gap-2 sm:gap-3 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 border-[2.5px] border-[#0E0E10] bg-[#0E0E10] text-[#FFFFFF] flex items-center justify-center shrink-0">
              <Compass size={18} strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-xl font-extrabold tracking-tight text-[#0E0E10] leading-snug py-0.5">
                {t('arenaAtlasTitle')}
              </h2>
              <p className="hidden xs:block text-[11px] font-mono text-[#52525B] leading-snug">
                {t('arenaAtlasSub')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                gameAudio.playUiClick();
                setPeek3D((v) => !v);
              }}
              aria-pressed={peek3D}
              aria-label={peek3D ? t('expandPanel') : t('peek3d')}
              title={peek3D ? t('expandPanel') : t('peek3d')}
              className={`min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3 border-[2.5px] border-[#0E0E10] shadow-[0_2px_0_#0E0E10] sm:shadow-[0_3px_0_#0E0E10] active:translate-y-[1px] text-[10px] sm:text-[11px] font-mono font-extrabold uppercase tracking-wider flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                peek3D ? 'bg-[#0E0E10] text-[#FFFFFF]' : 'bg-[#FFFFFF] hover:bg-[#F7F7F5] text-[#0E0E10]'
              }`}
            >
              <Eye size={14} />
              <span className="hidden xs:inline">{peek3D ? t('expandPanel') : t('peek3d')}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'fr' ? 'Fermer' : 'Close'}
              className="w-9 h-9 sm:w-10 sm:h-10 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-[2.5px] border-[#0E0E10] shadow-[0_2px_0_#0E0E10] sm:shadow-[0_3px_0_#0E0E10] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <UiIcon kind="close" size={16} />
            </button>
          </div>
        </header>

        {!peek3D && (
          <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[290px_1fr] lg:grid-rows-[1fr_auto] overflow-hidden">
            {/* Left Rail: Arenas */}
            <aside className="shrink-0 border-b-[2.5px] lg:border-b-0 lg:border-r-[2.5px] border-[#0E0E10] bg-[#ECECE8]/65 p-1.5 sm:p-2.5 lg:p-3.5 overflow-x-auto lg:overflow-x-hidden lg:overflow-y-auto brutal-scroll">
              <div className="flex lg:flex-col gap-1.5 sm:gap-2 min-w-max lg:min-w-0">
                {SPAWN_ARENAS.map((arena) => {
                  const arenaLoc = getLocalizedArenaDef(arena.id, lang);
                  const isUnlocked = effectiveLevel >= arena.unlockLevel;
                  const isEquipped = progression.selectedArena === arena.id;
                  const isSelected = inspected.id === arena.id;
                  const arenaKey = getUnlockKey('arena', arena.id);
                  const isUnseen = isUnlocked && unseenKeys.has(arenaKey);

                  return (
                    <button
                      key={arena.id}
                      type="button"
                      onClick={() => handleInspect(arena)}
                      className={`relative text-left p-1.5 sm:p-2 border-[2.5px] transition-all flex items-center gap-2 min-w-[152px] sm:min-w-[190px] lg:min-w-0 lg:w-full cursor-pointer ${
                        isSelected
                          ? 'bg-[#FFFFFF] border-[#0E0E10] shadow-[0_3px_0_#0E0E10] ring-2 ring-[#0E0E10]'
                          : isUnlocked
                            ? 'bg-[#FFFFFF]/85 hover:bg-[#FFFFFF] border-[#0E0E10]/70 shadow-[0_2px_0_#0E0E10]'
                            : 'bg-[#E4E4E7] hover:bg-[#DCDCE0] border-[#71717A] text-[#52525B]'
                      }`}
                    >
                      <ArenaPreviewGlyph
                        arenaId={arena.id}
                        accentCss={arena.accentCss}
                        locked={!isUnlocked}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] sm:text-xs font-extrabold text-[#0E0E10] leading-snug">
                            {arenaLoc.name}
                          </span>
                          {isUnseen && <NotifyBadge label="NEW" tone="amber" className="shrink-0" />}
                        </div>
                        <div className="text-[10px] font-mono font-bold text-[#52525B] tabular-nums leading-snug">
                          {isUnlocked
                            ? arenaLoc.difficultyBadge
                            : lang === 'fr'
                              ? `P.${arena.unlockTier} · ${arenaLoc.difficultyBadge}`
                              : `T.${arena.unlockTier} · ${arenaLoc.difficultyBadge}`}
                        </div>
                      </div>
                      {isEquipped && (
                        <span
                          className="w-2 h-2 border border-[#0E0E10] shrink-0"
                          style={{ backgroundColor: arena.accentCss }}
                          title={t('arenaEquippedBtn')}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Right Pane: Inspected Arena Tactical Dossier */}
            <ScrollArea className="flex-1 min-h-0" contentClassName="p-2.5 sm:p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-2.5 sm:space-y-3.5" fadeColor="#F7F7F5">
              <AnimatePresence mode="wait">
                <motion.div
                  key={inspected.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-2.5 sm:space-y-3.5"
                >
                  <ArenaTopologyStage arena={inspected} unlocked={unlocked} lang={lang} />

                  {/* Title & Lore */}
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-base sm:text-xl font-extrabold tracking-tight text-[#0E0E10] leading-snug py-0.5">
                        {inspectedLoc.name}
                      </h3>
                      <span
                        className={`px-2 py-0.5 border text-[11px] font-mono font-extrabold tabular-nums ${
                          !unlocked
                            ? 'bg-[#E4E4E7] border-[#71717A] text-[#52525B]'
                            : inspectedLightAccent
                              ? 'bg-[#FEF3C7] border-[#B45309] text-[#78350F]'
                              : 'bg-[#FFFFFF] border-[#0E0E10]'
                        }`}
                        style={unlocked && !inspectedLightAccent ? { color: inspected.accentCss } : undefined}
                      >
                        {inspectedLoc.difficultyBadge}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm font-semibold text-[#27272A] leading-snug">
                      {inspectedLoc.subtitle}
                    </p>
                    <p className="text-[11px] sm:text-xs text-[#52525B] leading-snug">
                      {inspectedLoc.mechanicHint}
                    </p>
                  </div>

                  {/* Compact Architectural 3-Column Spec Grid */}
                  <div className="border-y-2 border-[#0E0E10]/15 py-2 sm:py-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
                    <div className="space-y-0.5 pb-2 border-b sm:pb-0 sm:border-b-0 sm:pr-2 sm:border-r border-[#0E0E10]/15">
                      <div className="text-[9.5px] sm:text-[10px] font-mono font-extrabold uppercase tracking-wider text-[#52525B] leading-snug">
                        {t('arenaPassiveTitle')}
                      </div>
                      <div className="text-[11px] sm:text-xs font-bold text-[#0E0E10] leading-snug">
                        {inspectedLoc.passiveSummary}
                      </div>
                    </div>

                    <div className="space-y-0.5 pb-2 border-b sm:pb-0 sm:border-b-0 sm:px-1.5 sm:border-r border-[#0E0E10]/15">
                      <div className="text-[9.5px] sm:text-[10px] font-mono font-extrabold uppercase tracking-wider text-[#52525B] leading-snug">
                        {t('arenaEventTitle')}
                      </div>
                      <div className="text-[11px] sm:text-xs font-bold text-[#0E0E10] leading-snug">
                        {inspectedLoc.eventLabel}
                      </div>
                    </div>

                    <div className="space-y-0.5 sm:pl-1.5">
                      <div className="text-[9.5px] sm:text-[10px] font-mono font-extrabold uppercase tracking-wider text-[#52525B] leading-snug">
                        {t('arenaYieldTitle')}
                      </div>
                      <div className="text-[11px] sm:text-xs font-extrabold font-mono tabular-nums text-[#0E0E10] leading-snug">
                        {inspectedLoc.difficultyBadge}
                      </div>
                      <div className="text-[9.5px] sm:text-[10.5px] font-mono text-[#52525B] leading-snug">
                        {inspected.unlockTier === 0
                          ? lang === 'fr'
                            ? 'Libre'
                            : 'Open'
                          : lang === 'fr'
                            ? `Palier ${inspected.unlockTier}`
                            : `Tier ${inspected.unlockTier}`}
                      </div>
                    </div>
                  </div>

                  {/* Obstacles & Collision (+ concise non-redundant atmosphere note) */}
                  <div className="pb-2 border-b-2 border-[#0E0E10]/10 space-y-0.5">
                    <div className="text-[9.5px] sm:text-[10px] font-mono font-extrabold uppercase tracking-wider text-[#52525B] leading-snug">
                      {lang === 'fr' ? 'Collisions & Décors' : 'Obstacles & Collision'}
                    </div>
                    <div className="text-[11px] sm:text-xs font-bold text-[#0E0E10] leading-snug">
                      {inspectedLoc.collisionSummary}
                    </div>
                    <div className="text-[10.5px] sm:text-[11px] font-mono text-[#52525B] leading-snug">
                      {ARENA_ATMOSPHERE_FLAVOR[inspected.id][lang]}
                    </div>
                  </div>

                  {/* Native Enemy Roster */}
                  <div className="space-y-1">
                    <div className="text-[9px] sm:text-[10px] font-mono font-extrabold uppercase tracking-wider text-[#52525B]">
                      {t('arenaBestiaryTitle')} ({inspected.enemyPool.length})
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1">
                      {inspected.enemyPool.map((kind) => {
                        const loc = localizeEnemyCatalogEntry(kind, lang);
                        return (
                          <div key={kind} className="flex items-start gap-1.5 text-[10.5px] sm:text-xs leading-tight">
                            <span
                              className="w-1.5 h-1.5 mt-1 border border-[#0E0E10] shrink-0"
                              style={{ backgroundColor: inspected.accentCss }}
                            />
                            <div className="min-w-0">
                              <span className="font-bold text-[#0E0E10]">{loc.description}</span>
                              <span className="text-[#52525B]"> — {loc.trait}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </ScrollArea>

            {/* Footer Action Strip */}
            <div className="lg:col-span-2 border-t-[2.5px] border-[#0E0E10] bg-[#ECECE8] px-3 sm:px-6 py-2 sm:py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
              {!unlocked ? (
                <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#52525B]">
                  <Lock size={14} strokeWidth={2.5} />
                  <span>
                    {lang === 'fr'
                      ? `Débloquée au Palier ${inspected.unlockTier} — Accomplir les missions du Palier ${inspected.unlockTier}`
                      : `Unlocks at Tier ${inspected.unlockTier} — Complete Tier ${inspected.unlockTier} missions`}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#0E0E10]">
                  <span
                    className="w-2.5 h-2.5 border border-[#0E0E10] shrink-0"
                    style={{ backgroundColor: inspected.accentCss }}
                    aria-hidden="true"
                  />
                  <span>
                    {active
                      ? lang === 'fr'
                        ? `${inspectedLoc.name} est prête en arrière-plan 3D.`
                        : `${inspectedLoc.name} is active on the 3D stage.`
                      : inspectedLoc.name}
                  </span>
                </div>
              )}

              <div className="flex items-center gap-2 ml-auto">
                {unlocked && !active && (
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playUiSelect();
                      onSelectArena(inspected.id);
                      onAcknowledgeKeys([getUnlockKey('arena', inspected.id)]);
                    }}
                    className="min-h-[42px] px-4 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-[2.5px] border-[#0E0E10] shadow-[0_3px_0_#0E0E10] text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t('arenaEquipBtn')}
                  </button>
                )}

                {unlocked && active && (
                  <span className="min-h-[42px] px-3.5 bg-[#FFFFFF] border-[2.5px] border-[#0E0E10] text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap shrink-0">
                    <Check size={14} strokeWidth={2.6} />
                    <span>{t('arenaEquippedBtn')}</span>
                  </span>
                )}

                {unlocked && onLaunchArena && (
                  <ChromeTiltButton
                    tiltDeg={6}
                    onClick={() => {
                      if (!active) {
                        onSelectArena(inspected.id);
                        onAcknowledgeKeys([getUnlockKey('arena', inspected.id)]);
                      }
                      onClose();
                      onLaunchArena();
                    }}
                    style={{ borderBottomColor: inspected.accentCss }}
                    className="min-h-[42px] px-4 bg-[#0E0E10] hover:bg-[#27272A] text-[#FFFFFF] border-[2.5px] border-[#0E0E10] border-b-4 shadow-[0_3px_0_#0E0E10] text-xs font-extrabold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    <Play size={13} fill="currentColor" />
                    <span>{t('arenaLaunchBtn')}</span>
                  </ChromeTiltButton>
                )}
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
