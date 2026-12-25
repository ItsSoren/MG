import type {
  CodexStore,
  EnchantmentColorId,
  EnemyKind,
  EnergyColorId,
  EnergyColorPalette,
  KillTierBonusSummary,
  MapStyleId,
  MeritSkillId,
  MeritStore,
  PlayerBannerColorId,
  PlayerProgressionStore,
  PlayerTitleId,
  RunXpBreakdown,
  SpawnArenaId,
  TesseractColorId,
  TesseractMaterialId,
  WeaponId,
} from './types';
import { isDebugSandboxActive } from './debugSandbox';
import { MAP_STYLES, getMapStyleCost, getMapStyleUnlockLevel } from './mapStyles';

const PROGRESSION_STORAGE_KEY = 'magic_geometry_progression_v3';
const LEGACY_PROGRESSION_STORAGE_KEY_V2 = 'magic_geometry_progression_v2';
const LEGACY_PROGRESSION_STORAGE_KEY = 'magic_geometry_progression_v1';

export const MAX_ACCOUNT_LEVEL = 100;
export const MAX_MISSION_TIER = 30;
export const MAX_KILL_TIER = 30;

export function getUnlockTierForLevel(unlockLevel: number): number {
  if (unlockLevel <= 1) return 0;
  return Math.max(1, Math.min(MAX_MISSION_TIER, Math.ceil(unlockLevel / 5)));
}

export function getCompatLevelForMissionTier(missionTier: number): number {
  const cleanTier = Math.max(0, Math.min(MAX_MISSION_TIER, Math.floor(missionTier)));
  return cleanTier <= 0 ? 1 : Math.min(MAX_ACCOUNT_LEVEL, cleanTier * 5);
}

export const STARTER_UNLOCK_LEVELS: Record<WeaponId, number> = {
  lance: 1,            // Palier 0 (Départ)
  cube_volley: 1,      // Palier 0 (Départ)
  laser: 5,            // Palier 1
  orbit: 10,           // Palier 2
  familiar: 15,        // Palier 3
  disc: 20,            // Palier 4
  arc: 25,             // Palier 5
  quake: 25,           // Palier 5
  mortar: 30,          // Palier 6
  pylon: 30,           // Palier 6
  scythe: 35,          // Palier 7
  vortex: 35,          // Palier 7
  whip: 40,            // Palier 8
  trail: 40,           // Palier 8
  star_boomerang: 45,  // Palier 9
  tesseract_mines: 50, // Palier 10
  pendulum: 50,        // Palier 10
  diapason: 55,        // Palier 11
  guillotine: 55,      // Palier 11
  minkowski: 60,       // Palier 12
  prism_array: 60,     // Palier 12
  hyperfold: 65,       // Palier 13
  solar_beam: 65,      // Palier 13
  kaleideod: 70,       // Palier 14
  barrier_3d: 75,      // Palier 15
};

export const FIVE_STARTER_WEAPONS: WeaponId[] = [
  'lance',
  'cube_volley',
  'laser',
  'orbit',
  'familiar',
  'disc',
];

export const CONSTELLATION_UNLOCK_LEVELS: Record<MeritSkillId, number> = {
  vitality: 1,        // Palier 0
  might: 10,          // Palier 2
  haste: 20,          // Palier 4
  velocity: 30,       // Palier 6
  amplitude: 40,      // Palier 8
  compression: 50,    // Palier 10
  siphon: 60,         // Palier 12
  pact_swarm: 65,     // Palier 13
  pact_ascension: 70, // Palier 14
  pact_void: 75,      // Palier 15
};

export interface TesseractColorDef {
  id: TesseractColorId;
  name: string;
  rarityLabel: string;
  unlockLevel: number;
  hex: number;
  css: string;
}

export const TESSERACT_COLORS: TesseractColorDef[] = [
  {
    id: 'obsidian',
    name: 'Obsidian Black',
    rarityLabel: 'Starter',
    unlockLevel: 1,
    hex: 0x09090b,
    css: '#09090B',
  },
  {
    id: 'slate_chalk',
    name: 'Alabaster Chalk',
    rarityLabel: 'Common',
    unlockLevel: 6,
    hex: 0xe4e4e7,
    css: '#E4E4E7',
  },
  {
    id: 'titanium_silver',
    name: 'Titanium Silver',
    rarityLabel: 'Common',
    unlockLevel: 11,
    hex: 0x94a3b8,
    css: '#94A3B8',
  },
  {
    id: 'bronze_forge',
    name: 'Forged Bronze',
    rarityLabel: 'Uncommon',
    unlockLevel: 16,
    hex: 0xb45309,
    css: '#B45309',
  },
  {
    id: 'vermilion_lacquer',
    name: 'Vermilion Lacquer',
    rarityLabel: 'Uncommon',
    unlockLevel: 22,
    hex: 0xdc2626,
    css: '#DC2626',
  },
  {
    id: 'cobalt_steel',
    name: 'Cobalt Steel',
    rarityLabel: 'Uncommon',
    unlockLevel: 28,
    hex: 0x1d4ed8,
    css: '#1D4ED8',
  },
  {
    id: 'teal_patina',
    name: 'Teal Patina',
    rarityLabel: 'Rare',
    unlockLevel: 34,
    hex: 0x0d9488,
    css: '#0D9488',
  },
  {
    id: 'emerald_jade',
    name: 'Deep Jade',
    rarityLabel: 'Rare',
    unlockLevel: 42,
    hex: 0x047857,
    css: '#047857',
  },
  {
    id: 'rose_quartz',
    name: 'Rose Quartz',
    rarityLabel: 'Rare',
    unlockLevel: 50,
    hex: 0xe11d48,
    css: '#E11D48',
  },
  {
    id: 'crimson_ruby',
    name: 'Crimson Ruby',
    rarityLabel: 'Rare',
    unlockLevel: 58,
    hex: 0xbe123c,
    css: '#BE123C',
  },
  {
    id: 'void_indigo',
    name: 'Void Indigo',
    rarityLabel: 'Prestige',
    unlockLevel: 68,
    hex: 0x312e81,
    css: '#312E81',
  },
  {
    id: 'amethyst_royal',
    name: 'Royal Amethyst',
    rarityLabel: 'Prestige',
    unlockLevel: 76,
    hex: 0x7e22ce,
    css: '#7E22CE',
  },
  {
    id: 'astral_platinum',
    name: 'Astral Platinum',
    rarityLabel: 'Mythic',
    unlockLevel: 84,
    hex: 0xf8fafc,
    css: '#F8FAFC',
  },
  {
    id: 'terracotta_ochre',
    name: 'Sienna Ochre',
    rarityLabel: 'Common',
    unlockLevel: 3,
    hex: 0xd97706,
    css: '#D97706',
  },
  {
    id: 'arctic_glacier',
    name: 'Arctic Glacier',
    rarityLabel: 'Uncommon',
    unlockLevel: 14,
    hex: 0x38bdf8,
    css: '#38BDF8',
  },
  {
    id: 'acid_chartreuse',
    name: 'Acid Chartreuse',
    rarityLabel: 'Rare',
    unlockLevel: 38,
    hex: 0x84cc16,
    css: '#84CC16',
  },
  {
    id: 'abyssal_coral',
    name: 'Abyssal Coral',
    rarityLabel: 'Prestige',
    unlockLevel: 64,
    hex: 0xff6b4a,
    css: '#FF6B4A',
  },
  {
    id: 'celestial_gold',
    name: 'Celestial Gold',
    rarityLabel: 'Mythic',
    unlockLevel: 92,
    hex: 0xf5b82e,
    css: '#F59E0B',
  },
];

export interface TesseractMaterialDef {
  id: TesseractMaterialId;
  name: string;
  subtitle: string;
  unlockLevel: number;
  metalness: number;
  roughness: number;
  opacity: number;
  transparent: boolean;
  clearcoat?: number;
  clearcoatRoughness?: number;
  iridescence?: number;
  iridescenceIOR?: number;
  sheen?: number;
  sheenRoughness?: number;
  isOgExclusive?: boolean;
  swatchGradient: string;
}

export const TESSERACT_MATERIALS: TesseractMaterialDef[] = [
  {
    id: 'matte_clay',
    name: 'Matte Clay',
    subtitle: 'Raw non-reflective finish',
    unlockLevel: 1,
    metalness: 0.04,
    roughness: 0.94,
    opacity: 1,
    transparent: false,
    swatchGradient: 'linear-gradient(135deg, #52525B 0%, #3F3F46 100%)',
  },
  {
    id: 'satin_ceramic',
    name: 'Satin Ceramic',
    subtitle: 'Smooth soft-sheen finish',
    unlockLevel: 10,
    metalness: 0.14,
    roughness: 0.42,
    opacity: 1,
    transparent: false,
    clearcoat: 0.28,
    clearcoatRoughness: 0.34,
    swatchGradient: 'linear-gradient(135deg, #F4F4F5 0%, #A1A1AA 55%, #52525B 100%)',
  },
  {
    id: 'frosted_quartz',
    name: 'Frosted Quartz',
    subtitle: 'Diffused mineral translucency',
    unlockLevel: 18,
    metalness: 0.08,
    roughness: 0.32,
    opacity: 0.78,
    transparent: true,
    clearcoat: 0.5,
    clearcoatRoughness: 0.24,
    swatchGradient:
      'linear-gradient(135deg, rgba(248,250,252,0.92) 0%, rgba(148,163,184,0.55) 60%, rgba(226,232,240,0.85) 100%)',
  },
  {
    id: 'brushed_metal',
    name: 'Brushed Metal',
    subtitle: 'Taut machined reflections',
    unlockLevel: 25,
    metalness: 0.78,
    roughness: 0.26,
    opacity: 1,
    transparent: false,
    clearcoat: 0.22,
    clearcoatRoughness: 0.25,
    swatchGradient: 'linear-gradient(135deg, #E4E4E7 0%, #71717A 45%, #D4D4D8 100%)',
  },
  {
    id: 'anodized_chrome',
    name: 'Anodized Chrome',
    subtitle: 'Razor-sharp liquid mirror alloy',
    unlockLevel: 36,
    metalness: 0.96,
    roughness: 0.08,
    opacity: 1,
    transparent: false,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    swatchGradient: 'linear-gradient(135deg, #FFFFFF 0%, #94A3B8 38%, #0F172A 54%, #E2E8F0 100%)',
  },
  {
    id: 'translucent_crystal',
    name: 'Translucent Crystal',
    subtitle: 'Pure prismatic optical glass',
    unlockLevel: 45,
    metalness: 0.12,
    roughness: 0.06,
    opacity: 0.62,
    transparent: true,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    iridescence: 0.35,
    iridescenceIOR: 1.35,
    swatchGradient:
      'linear-gradient(135deg, rgba(255,255,255,0.95) 0%, rgba(125,211,252,0.48) 50%, rgba(161,161,170,0.45) 100%)',
  },
  {
    id: 'iridescent_prism',
    name: 'Iridescent Prism',
    subtitle: 'Dichroic oil-slick refraction film',
    unlockLevel: 54,
    metalness: 0.52,
    roughness: 0.08,
    opacity: 1,
    transparent: false,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    iridescence: 1.0,
    iridescenceIOR: 1.85,
    swatchGradient:
      'linear-gradient(135deg, #22D3EE 0%, #A855F7 35%, #F43F5E 68%, #FACC15 100%)',
  },
  {
    id: 'obsidian',
    name: 'Polished Obsidian',
    subtitle: 'Specular volcanic glass',
    unlockLevel: 65,
    metalness: 0.62,
    roughness: 0.06,
    opacity: 1,
    transparent: false,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    swatchGradient: 'linear-gradient(135deg, #3F3F46 0%, #09090B 60%, #27272A 100%)',
  },
  {
    id: 'velvet_carbon',
    name: 'Velvet Carbon',
    subtitle: 'Soft-touch carbon fiber sheen',
    unlockLevel: 74,
    metalness: 0.34,
    roughness: 0.44,
    opacity: 1,
    transparent: false,
    sheen: 1.0,
    sheenRoughness: 0.24,
    clearcoat: 0.48,
    clearcoatRoughness: 0.26,
    swatchGradient: 'linear-gradient(135deg, #27272A 0%, #18181B 50%, #52525B 100%)',
  },
  {
    id: 'solar_mercury',
    name: 'Liquid Mercury',
    subtitle: 'Chromatic molten alloy finish',
    unlockLevel: 88,
    metalness: 1.0,
    roughness: 0.02,
    opacity: 1,
    transparent: false,
    clearcoat: 1.0,
    clearcoatRoughness: 0.015,
    iridescence: 1.0,
    iridescenceIOR: 1.85,
    swatchGradient: 'linear-gradient(135deg, #F8FAFC 0%, #CBD5E1 35%, #38BDF8 65%, #0F172A 100%)',
  },
  {
    id: 'og_glitch_matrix',
    name: 'OG Matrix [GLITCH]',
    subtitle: 'Veteran phosphor-green glitch obsidian finish',
    unlockLevel: 1,
    metalness: 0.94,
    roughness: 0.08,
    opacity: 1,
    transparent: false,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    iridescence: 0.85,
    iridescenceIOR: 1.65,
    isOgExclusive: true,
    swatchGradient: 'linear-gradient(135deg, #020805 0%, #052E16 38%, #00FF66 78%, #DCFCE7 100%)',
  },
];

export interface EnergyColorDef {
  id: EnergyColorId;
  name: string;
  rarityLabel: string;
  unlockLevel: number;
  hex: number;
  css: string;
  isOgExclusive?: boolean;
  palette: EnergyColorPalette;
}

export const ENERGY_COLORS: EnergyColorDef[] = [
  {
    id: 'prism_classic',
    name: 'Prismatic White',
    rarityLabel: 'Starter',
    unlockLevel: 1,
    hex: 0xffffff,
    css: '#FFFFFF',
    palette: {
      primaryHex: 0xffffff,
      secondaryHex: 0x38bdf8,
      glowHex: 0xe0f2fe,
      ambientHex: 0x0284c7,
      cssPrimary: '#FFFFFF',
      cssSecondary: '#38BDF8',
    },
  },
  {
    id: 'cyan_flux',
    name: 'Electric Cyan',
    rarityLabel: 'Starter',
    unlockLevel: 1,
    hex: 0x06b6d4,
    css: '#06B6D4',
    palette: {
      primaryHex: 0x22d3ee,
      secondaryHex: 0x06b6d4,
      glowHex: 0x67e8f9,
      ambientHex: 0x0891b2,
      cssPrimary: '#06B6D4',
      cssSecondary: '#67E8F9',
    },
  },
  {
    id: 'emerald_pulse',
    name: 'Pure Emerald',
    rarityLabel: 'Uncommon',
    unlockLevel: 14,
    hex: 0x10b981,
    css: '#10B981',
    palette: {
      primaryHex: 0x34d399,
      secondaryHex: 0x10b981,
      glowHex: 0x6ee7b7,
      ambientHex: 0x059669,
      cssPrimary: '#10B981',
      cssSecondary: '#34D399',
    },
  },
  {
    id: 'azure_plasma',
    name: 'Azure Plasma',
    rarityLabel: 'Uncommon',
    unlockLevel: 21,
    hex: 0x3b82f6,
    css: '#3B82F6',
    palette: {
      primaryHex: 0x60a5fa,
      secondaryHex: 0x3b82f6,
      glowHex: 0x93c5fd,
      ambientHex: 0x1d4ed8,
      cssPrimary: '#3B82F6',
      cssSecondary: '#60A5FA',
    },
  },
  {
    id: 'amber_solar',
    name: 'Solar Amber',
    rarityLabel: 'Uncommon',
    unlockLevel: 28,
    hex: 0xf59e0b,
    css: '#F59E0B',
    palette: {
      primaryHex: 0xfbbf24,
      secondaryHex: 0xf59e0b,
      glowHex: 0xfde68a,
      ambientHex: 0xd97706,
      cssPrimary: '#F59E0B',
      cssSecondary: '#FBBF24',
    },
  },
  {
    id: 'crimson_flare',
    name: 'Crimson Flare',
    rarityLabel: 'Rare',
    unlockLevel: 38,
    hex: 0xf43f5e,
    css: '#F43F5E',
    palette: {
      primaryHex: 0xfb7185,
      secondaryHex: 0xf43f5e,
      glowHex: 0xfecdd3,
      ambientHex: 0xe11d48,
      cssPrimary: '#F43F5E',
      cssSecondary: '#FB7185',
    },
  },
  {
    id: 'violet_astral',
    name: 'Astral Violet',
    rarityLabel: 'Rare',
    unlockLevel: 48,
    hex: 0xa855f7,
    css: '#A855F7',
    palette: {
      primaryHex: 0xc084fc,
      secondaryHex: 0xa855f7,
      glowHex: 0xe9d5ff,
      ambientHex: 0x7c3aed,
      cssPrimary: '#A855F7',
      cssSecondary: '#C084FC',
    },
  },
  {
    id: 'frost_mint',
    name: 'Frost Mint',
    rarityLabel: 'Prestige',
    unlockLevel: 62,
    hex: 0x2dd4bf,
    css: '#2DD4BF',
    palette: {
      primaryHex: 0x5eead4,
      secondaryHex: 0x2dd4bf,
      glowHex: 0xccfbf1,
      ambientHex: 0x0f766e,
      cssPrimary: '#2DD4BF',
      cssSecondary: '#5EEAD4',
    },
  },
  {
    id: 'crimson_nova',
    name: 'Stellar Magenta',
    rarityLabel: 'Prestige',
    unlockLevel: 72,
    hex: 0xec4899,
    css: '#EC4899',
    palette: {
      primaryHex: 0xf472b6,
      secondaryHex: 0xec4899,
      glowHex: 0xfce7f3,
      ambientHex: 0xbe185d,
      cssPrimary: '#EC4899',
      cssSecondary: '#F472B6',
    },
  },
  {
    id: 'coral_ignition',
    name: 'Coral Ignition',
    rarityLabel: 'Common',
    unlockLevel: 5,
    hex: 0xff6b4a,
    css: '#FF6B4A',
    palette: {
      primaryHex: 0xff8a65,
      secondaryHex: 0xff6b4a,
      glowHex: 0xffd7c8,
      ambientHex: 0xd94826,
      cssPrimary: '#FF6B4A',
      cssSecondary: '#FF9E80',
    },
  },
  {
    id: 'chartreuse_volt',
    name: 'Kinetic Lime',
    rarityLabel: 'Uncommon',
    unlockLevel: 18,
    hex: 0xa3e635,
    css: '#A3E635',
    palette: {
      primaryHex: 0xbef264,
      secondaryHex: 0x84cc16,
      glowHex: 0xecfccb,
      ambientHex: 0x4d7c0f,
      cssPrimary: '#A3E635',
      cssSecondary: '#BEF264',
    },
  },
  {
    id: 'glacier_ice',
    name: 'Glacier Prism',
    rarityLabel: 'Rare',
    unlockLevel: 32,
    hex: 0x7dd3fc,
    css: '#7DD3FC',
    palette: {
      primaryHex: 0xbae6fd,
      secondaryHex: 0x38bdf8,
      glowHex: 0xf0f9ff,
      ambientHex: 0x0284c7,
      cssPrimary: '#7DD3FC',
      cssSecondary: '#BAE6FD',
    },
  },
  {
    id: 'obsidian_eclipse',
    name: 'Eclipse Umbra',
    rarityLabel: 'Mythic',
    unlockLevel: 82,
    hex: 0x818cf8,
    css: '#818CF8',
    palette: {
      primaryHex: 0xa5b4fc,
      secondaryHex: 0x6366f1,
      glowHex: 0xe0e7ff,
      ambientHex: 0x3730a3,
      cssPrimary: '#818CF8',
      cssSecondary: '#A5B4FC',
    },
  },
  {
    id: 'pure_gold',
    name: 'Absolute Gold',
    rarityLabel: 'Mythic',
    unlockLevel: 95,
    hex: 0xfacc15,
    css: '#EAB308',
    palette: {
      primaryHex: 0xfef08a,
      secondaryHex: 0xfacc15,
      glowHex: 0xfef9c3,
      ambientHex: 0xb45309,
      cssPrimary: '#EAB308',
      cssSecondary: '#FEF08A',
    },
  },
  {
    id: 'og_matrix_glow',
    name: 'Matrix Phosphor',
    rarityLabel: 'OG Exclusive',
    unlockLevel: 1,
    hex: 0x00ff66,
    css: '#00FF66',
    isOgExclusive: true,
    palette: {
      primaryHex: 0x00ff66,
      secondaryHex: 0x10b981,
      glowHex: 0xbbf7d0,
      ambientHex: 0x047857,
      cssPrimary: '#00FF66',
      cssSecondary: '#4ADE80',
    },
  },
];

export interface EnchantmentColorDef {
  id: EnchantmentColorId;
  name: string;
  rarityLabel: string;
  unlockLevel: number;
  hex: number;
  css: string;
  isRainbow?: boolean;
  isBiColor?: boolean;
  secondaryHex?: number;
  /** 0=diagonal bands, 1=concentric rings, 2=rune lattice, 3=solar rays, 4=double helix, 5=lightning veins, 6=hex crystal, 7=kaleidoscope petals */
  patternId: number;
  swatchGradient: string;
}

export const ENCHANTMENT_COLORS: EnchantmentColorDef[] = [
  {
    id: 'arcane_violet',
    name: 'Arcane Violet',
    rarityLabel: 'Classic Glint',
    unlockLevel: 1,
    hex: 0xa855f7,
    css: '#A855F7',
    patternId: 0,
    swatchGradient: 'linear-gradient(135deg, #4C1D95 0%, #A855F7 50%, #F3E8FF 100%)',
  },
  {
    id: 'aether_cyan',
    name: 'Aether Cyan',
    rarityLabel: 'Common',
    unlockLevel: 8,
    hex: 0x22d3ee,
    css: '#22D3EE',
    patternId: 1,
    swatchGradient: 'linear-gradient(135deg, #0E7490 0%, #22D3EE 50%, #ECFEFF 100%)',
  },
  {
    id: 'emerald_rune',
    name: 'Emerald Rune',
    rarityLabel: 'Uncommon',
    unlockLevel: 19,
    hex: 0x10b981,
    css: '#10B981',
    patternId: 2,
    swatchGradient: 'linear-gradient(135deg, #065F46 0%, #10B981 50%, #D1FAE5 100%)',
  },
  {
    id: 'bicolor_void_gold',
    name: 'Void & Solar Gold',
    rarityLabel: 'Bi-Color',
    unlockLevel: 25,
    hex: 0x8b5cf6,
    secondaryHex: 0xfacc15,
    isBiColor: true,
    css: '#8B5CF6',
    patternId: 4,
    swatchGradient: 'linear-gradient(135deg, #7C3AED 0%, #A855F7 45%, #FACC15 80%, #FEF9C3 100%)',
  },
  {
    id: 'solar_gold',
    name: 'Solar Gold',
    rarityLabel: 'Uncommon',
    unlockLevel: 32,
    hex: 0xfacc15,
    css: '#FACC15',
    patternId: 3,
    swatchGradient: 'linear-gradient(135deg, #92400E 0%, #FACC15 52%, #FEF9C3 100%)',
  },
  {
    id: 'crimson_curse',
    name: 'Crimson Curse',
    rarityLabel: 'Rare',
    unlockLevel: 46,
    hex: 0xf43f5e,
    css: '#F43F5E',
    patternId: 5,
    swatchGradient: 'linear-gradient(135deg, #881337 0%, #F43F5E 50%, #FFE4E6 100%)',
  },
  {
    id: 'bicolor_cyber_magenta',
    name: 'Cyber & Magenta',
    rarityLabel: 'Bi-Color',
    unlockLevel: 50,
    hex: 0x06b6d4,
    secondaryHex: 0xec4899,
    isBiColor: true,
    css: '#06B6D4',
    patternId: 4,
    swatchGradient: 'linear-gradient(135deg, #0891B2 0%, #22D3EE 45%, #EC4899 82%, #FCE7F3 100%)',
  },
  {
    id: 'astral_rose',
    name: 'Astral Rose',
    rarityLabel: 'Rare',
    unlockLevel: 56,
    hex: 0xec4899,
    css: '#EC4899',
    patternId: 7,
    swatchGradient: 'linear-gradient(135deg, #831843 0%, #EC4899 50%, #FCE7F3 100%)',
  },
  {
    id: 'frost_silver',
    name: 'Frost Silver',
    rarityLabel: 'Prestige',
    unlockLevel: 68,
    hex: 0xe2e8f0,
    css: '#E2E8F0',
    patternId: 6,
    swatchGradient: 'linear-gradient(135deg, #475569 0%, #CBD5E1 50%, #FFFFFF 100%)',
  },
  {
    id: 'bicolor_astral_mint',
    name: 'Cobalt & Frost Mint',
    rarityLabel: 'Bi-Color',
    unlockLevel: 75,
    hex: 0x3b82f6,
    secondaryHex: 0x2dd4bf,
    isBiColor: true,
    css: '#3B82F6',
    patternId: 6,
    swatchGradient: 'linear-gradient(135deg, #1D4ED8 0%, #3B82F6 45%, #2DD4BF 80%, #CCFBF1 100%)',
  },
  {
    id: 'void_indigo',
    name: 'Void Indigo',
    rarityLabel: 'Prestige',
    unlockLevel: 80,
    hex: 0x6366f1,
    css: '#6366F1',
    patternId: 1,
    swatchGradient: 'linear-gradient(135deg, #1E1B4B 0%, #6366F1 50%, #E0E7FF 100%)',
  },
  {
    id: 'bicolor_solar_crimson',
    name: 'Amber & Crimson Flame',
    rarityLabel: 'Bi-Color',
    unlockLevel: 90,
    hex: 0xf59e0b,
    secondaryHex: 0xf43f5e,
    isBiColor: true,
    css: '#F59E0B',
    patternId: 5,
    swatchGradient: 'linear-gradient(135deg, #B45309 0%, #F59E0B 45%, #F43F5E 80%, #FFE4E6 100%)',
  },
  {
    id: 'prismatic_glint',
    name: 'Prismatic Glint',
    rarityLabel: 'Mythic',
    unlockLevel: 96,
    hex: 0xffffff,
    css: '#FFFFFF',
    isRainbow: true,
    patternId: 7,
    swatchGradient:
      'linear-gradient(135deg, #F43F5E 0%, #FACC15 28%, #10B981 54%, #22D3EE 78%, #A855F7 100%)',
  },
];

export interface ArenaTerrainModifiers {
  damageMult: number;
  reloadMult: number;
  areaMult: number;
  speedMult: number;
  critBonus: number;
  magnetMult: number;
  projSpeedMult: number;
}

export interface SpawnArenaDef {
  id: SpawnArenaId;
  arenaIndex: number;
  accountXpMult: number;
  accountXpPct: number;
  name: string;
  nameEn: string;
  subtitle: string;
  subtitleEn: string;
  mechanicHint: string;
  mechanicHintEn: string;
  passiveSummary: string;
  passiveSummaryEn: string;
  eventLabel: string;
  eventLabelEn: string;
  enemyPool: EnemyKind[];
  unlockLevel: number;
  unlockTier: number;
  accentCss: string;
  difficultyMult: number;
  difficultyBadge: string;
  difficultyBadgeEn: string;
  collisionMode: 'none' | 'mixed' | 'strong';
  collisionSummary: string;
  collisionSummaryEn: string;
  terrainVarsSummary: string;
  terrainVarsSummaryEn: string;
  terrainMods: ArenaTerrainModifiers;
}

export const SPAWN_ARENAS: SpawnArenaDef[] = [
  {
    id: 'base',
    arenaIndex: 0,
    accountXpMult: 1,
    accountXpPct: 100,
    name: 'Royaume des Cubes',
    nameEn: 'Cube Realm',
    subtitle: 'Citadelle orthogonale · Cubes, éclaireurs & artilleurs',
    subtitleEn: 'Orthogonal citadel · Cubes, scouts & artillery',
    mechanicHint: 'Surface orthogonale ouverte : décors cubiques sans collision et projectiles accélérés',
    mechanicHintEn: 'Open orthogonal surface: non-colliding cube props and accelerated projectiles',
    passiveSummary: '+6% Cadence · +6% Critique · +8% Vit. projectiles',
    passiveSummaryEn: '+6% Fire rate · +6% Crit · +8% Projectile speed',
    eventLabel: 'Brume & Éclipses équilibrées',
    eventLabelEn: 'Balanced Mist & Eclipses',
    enemyPool: ['cube_scout', 'cube_heavy', 'cube_artillery', 'cube_fort'],
    unlockLevel: 1,
    unlockTier: 0,
    accentCss: '#2563EB',
    difficultyMult: 1.0,
    difficultyBadge: '×1.0 · Standard',
    difficultyBadgeEn: '×1.0 · Standard',
    collisionMode: 'none',
    collisionSummary: 'Décors cubiques sans collision (champ libre)',
    collisionSummaryEn: 'Non-colliding cube props (open field)',
    terrainVarsSummary: 'Visibilité 100% · Gravité stable · +8% Vitesse projectiles',
    terrainVarsSummaryEn: '100% Visibility · Stable gravity · +8% Projectile speed',
    terrainMods: {
      damageMult: 1.0,
      reloadMult: 1.06,
      areaMult: 1.0,
      speedMult: 1.0,
      critBonus: 0.06,
      magnetMult: 1.08,
      projSpeedMult: 1.08,
    },
  },
  {
    id: 'fog_desert',
    arenaIndex: 1,
    accountXpMult: 1,
    accountXpPct: 100,
    name: 'Cité des Tétraèdres',
    nameEn: 'Tetrahedron City',
    subtitle: 'Dunes pyramidales · Tétraèdres & flèches guidées',
    subtitleEn: 'Pyramidal dunes · Tetrahedra & homing arrows',
    mechanicHint: 'Obélisques pyramidaux solides servant de couvert contre les flèches guidées + tétraèdres flottants libres',
    mechanicHintEn: 'Solid pyramidal obelisks provide cover against homing arrows, plus floating pass-through tetrahedra',
    passiveSummary: '+12% Vitesse · +10% Zone · Couvert pyramidal',
    passiveSummaryEn: '+12% Speed · +10% Area · Pyramidal cover',
    eventLabel: 'Rafale de Sable (+18% Vitesse & Brume dorée)',
    eventLabelEn: 'Sand Squall (+18% Speed & Golden mist)',
    enemyPool: ['tetra_dart', 'spike_star', 'tetra_archer', 'tetra_laser', 'prism_turret'],
    unlockLevel: 5,
    unlockTier: 1,
    accentCss: '#D97706',
    difficultyMult: 1.25,
    difficultyBadge: '×1.25 · Modéré',
    difficultyBadgeEn: '×1.25 · Moderate',
    collisionMode: 'mixed',
    collisionSummary: 'Pyramides obélisques (collision) & tétraèdres flottants (libre)',
    collisionSummaryEn: 'Pyramid obelisks (solid cover) & floating tetrahedra (pass-through)',
    terrainVarsSummary: 'Brume dorée légère · Vents porteurs (+12% Vitesse, +10% Zone)',
    terrainVarsSummaryEn: 'Golden mist · Tailwind currents (+12% Speed, +10% Area)',
    terrainMods: {
      damageMult: 1.0,
      reloadMult: 1.0,
      areaMult: 1.1,
      speedMult: 1.12,
      critBonus: 0,
      magnetMult: 1.05,
      projSpeedMult: 1.04,
    },
  },
  {
    id: 'abyss',
    arenaIndex: 2,
    accountXpMult: 1,
    accountXpPct: 100,
    name: 'Arène des Tores',
    nameEn: 'Torus Arena',
    subtitle: 'Sanctuaire annulaire · Tores, anneaux & sentinelles',
    subtitleEn: 'Annular sanctum · Toruses, rings & sentinels',
    mechanicHint: 'Pénombre nocturne illuminée par vos armes, monolithes toriques solides et anneaux orbitaux sans collision',
    mechanicHintEn: 'Nocturnal twilight lit by your weapons, solid torus monoliths, and pass-through orbital rings',
    passiveSummary: '+18% Zone · +12% Critique · +25% Aimant',
    passiveSummaryEn: '+18% Area · +12% Crit · +25% Magnet',
    eventLabel: 'Montée Annulaire (+22% Cadence & Surcharge)',
    eventLabelEn: 'Annular Surge (+22% Fire rate & Overcharge)',
    enemyPool: ['torus_disc', 'torus_weaver', 'torus_sentinel', 'torus_healer'],
    unlockLevel: 10,
    unlockTier: 2,
    accentCss: '#6366F1',
    difficultyMult: 1.45,
    difficultyBadge: '×1.45 · Élevé',
    difficultyBadgeEn: '×1.45 · High',
    collisionMode: 'mixed',
    collisionSummary: 'Sanctuaires toriques (collision) & anneaux orbitaux (libre)',
    collisionSummaryEn: 'Torus sanctums (solid) & orbital rings (pass-through)',
    terrainVarsSummary: 'Pénombre lumineuse · Résonance annulaire (+18% Zone, +25% Aimant)',
    terrainVarsSummaryEn: 'Twilight aura · Annular resonance (+18% Area, +25% Magnet)',
    terrainMods: {
      damageMult: 1.04,
      reloadMult: 1.0,
      areaMult: 1.18,
      speedMult: 1.02,
      critBonus: 0.12,
      magnetMult: 1.25,
      projSpeedMult: 1.0,
    },
  },
  {
    id: 'colossal_island',
    arenaIndex: 3,
    accountXpMult: 1,
    accountXpPct: 100,
    name: 'Citadelle des Octaèdres',
    nameEn: 'Octahedron Citadel',
    subtitle: 'Plateaux fracturés · Failles & cristaux octaédriques',
    subtitleEn: 'Fractured plateaus · Rifts & octahedral crystals',
    mechanicHint: 'Plateaux suspendus entre des failles infranchissables, hérissés de cristaux octaédriques solides et d’éclats flottants',
    mechanicHintEn: 'Suspended plateaus between impassable rifts, lined with solid octahedral crystals and floating shards',
    passiveSummary: '+18% Dégâts · +12% Cadence · +8% Critique',
    passiveSummaryEn: '+18% Damage · +12% Fire rate · +8% Crit',
    eventLabel: 'Marées du Néant (+14% Vitesse & +18% Critique)',
    eventLabelEn: 'Void Tides (+14% Speed & +18% Crit)',
    enemyPool: ['octa_drone', 'orb_caster', 'octa_prism', 'octa_summoner', 'octa_shielder', 'dodeca_guard'],
    unlockLevel: 15,
    unlockTier: 3,
    accentCss: '#059669',
    difficultyMult: 1.75,
    difficultyBadge: '×1.75 · Très Élevé',
    difficultyBadgeEn: '×1.75 · Very High',
    collisionMode: 'mixed',
    collisionSummary: 'Failles du néant & cristaux octaédriques (collision) + éclats (libre)',
    collisionSummaryEn: 'Void rifts & octahedron crystals (solid) + hovering shards (pass-through)',
    terrainVarsSummary: 'Sol fracturé · Flux prismatique (+18% Dégâts, +12% Cadence)',
    terrainVarsSummaryEn: 'Fractured ground · Prismatic flux (+18% Damage, +12% Fire rate)',
    terrainMods: {
      damageMult: 1.18,
      reloadMult: 1.12,
      areaMult: 1.05,
      speedMult: 1.04,
      critBonus: 0.08,
      magnetMult: 1.1,
      projSpeedMult: 1.06,
    },
  },
  {
    id: 'columns_zone',
    arenaIndex: 4,
    accountXpMult: 1,
    accountXpPct: 100,
    name: 'Les Pylônes',
    nameEn: 'The Pylons',
    subtitle: 'Forteresse finale · Pylônes géants, obélisques & gardiens',
    subtitleEn: 'Final fortress · Giant pylons, obelisks & wardens',
    mechanicHint: 'Arène ultime parsemée de grands pylônes monolithiques (collision, Rayons-X, ricochets) et de flèches flottantes libres',
    mechanicHintEn: 'Late-game arena filled with monumental pylon monoliths (solid, X-Ray, ricochets) and floating pass-through spires',
    passiveSummary: '+24% Dégâts · +15% Cadence · +14% Zone · Ricochets',
    passiveSummaryEn: '+24% Damage · +15% Fire rate · +14% Area · Ricochets',
    eventLabel: 'Résonance des Pylônes (+18% Dégâts & +15% Zone)',
    eventLabelEn: 'Pylon Resonance (+18% Damage & +15% Area)',
    enemyPool: ['pylon_spark', 'obelisk_colossus', 'chrono_sentinel', 'pylon_warden', 'pylon_tesla', 'pylon_amplifier'],
    unlockLevel: 20,
    unlockTier: 4,
    accentCss: '#E11D48',
    difficultyMult: 2.15,
    difficultyBadge: '×2.15 · Extrême',
    difficultyBadgeEn: '×2.15 · Extreme',
    collisionMode: 'strong',
    collisionSummary: 'Grands pylônes monolithiques (collision, X-Ray) & flèches (libre)',
    collisionSummaryEn: 'Monumental pylons (solid, X-Ray, ricochet) & floating spires (pass-through)',
    terrainVarsSummary: 'Rayons-X actifs · Ricochets pinball +18% · Résonance d’ondes',
    terrainVarsSummaryEn: 'Active X-Ray · Pinball ricochets +18% · Shockwave resonance',
    terrainMods: {
      damageMult: 1.24,
      reloadMult: 1.15,
      areaMult: 1.14,
      speedMult: 1.05,
      critBonus: 0.06,
      magnetMult: 1.15,
      projSpeedMult: 1.08,
    },
  },
  {
    id: 'hourglass_sanctum',
    arenaIndex: 5,
    accountXpMult: 1,
    accountXpPct: 100,
    name: 'Les Gardiens du Temps',
    nameEn: 'Time Guardians',
    subtitle: 'Sanctuaire des Sabliers · 100 % Élite (3–5 Gardiens tactiques)',
    subtitleEn: 'Hourglass Sanctum · 100% Elite (3–5 tactical Guardians)',
    mechanicHint: 'Aucune horde : affrontez 3 à 5 Gardiens du Temps dotés de pouvoirs temporels modulaires (Rembobinage, Stase, Dash, Phase, Dilatation, Écho)',
    mechanicHintEn: 'No hordes: face 3 to 5 Time Guardians with modular temporal powers (Rewind, Stasis, Dash, Phase, Dilation, Echo)',
    passiveSummary: '+22% Dégâts · +18% Cadence · +10% Vitesse · +12% Critique',
    passiveSummaryEn: '+22% Damage · +18% Fire rate · +10% Speed · +12% Crit',
    eventLabel: 'Dérive Chronométrique (+20% Cadence & Poussière Dorée)',
    eventLabelEn: 'Chronometric Drift (+20% Fire rate & Golden Dust)',
    enemyPool: [
      'chrono_warden',
      'chrono_sniper',
      'chrono_lancer',
      'chrono_phantom',
      'chrono_dialist',
      'chrono_echo',
      'chrono_summoner',
      'chrono_mini',
    ],
    unlockLevel: 25,
    unlockTier: 5,
    accentCss: '#D4AF37',
    difficultyMult: 2.35,
    difficultyBadge: '×2.35 · Temporel',
    difficultyBadgeEn: '×2.35 · Temporal',
    collisionMode: 'none',
    collisionSummary: 'Astrolabes & sabliers dorés flottants (champ tactique dégagé)',
    collisionSummaryEn: 'Floating gilded hourglasses & astrolabes (open tactical field)',
    terrainVarsSummary: '100 % Élite (3–5 actifs) · Pouvoirs modulaires · Flux temporel (+22% Dégâts, +18% Cadence)',
    terrainVarsSummaryEn: '100% Elite (3–5 active) · Modular temporal powers · Chrono flux (+22% Damage, +18% Fire rate)',
    terrainMods: {
      damageMult: 1.22,
      reloadMult: 1.18,
      areaMult: 1.12,
      speedMult: 1.1,
      critBonus: 0.12,
      magnetMult: 1.25,
      projSpeedMult: 1.12,
    },
  },
];

export function getArenaAccountXpMult(arenaId: SpawnArenaId): number {
  const def = SPAWN_ARENAS.find((a) => a.id === arenaId);
  return def ? def.accountXpMult : 1;
}

export function getArenaAccountXpPct(arenaId: SpawnArenaId): number {
  const def = SPAWN_ARENAS.find((a) => a.id === arenaId);
  return def ? def.accountXpPct : 100;
}

export type UnlockCategoryKey =
  | 'starter'
  | 'arena'
  | 'color'
  | 'material'
  | 'energy'
  | 'enchant'
  | 'constellation'
  | 'codex_enemy'
  | 'codex_awaken'
  | 'codex_synergy';

export function getUnlockKey(category: UnlockCategoryKey, id: string): string {
  return `${category}:${id}`;
}

export function getBaselineStarterSeenKeys(): string[] {
  return [
    getUnlockKey('starter', 'lance'),
    getUnlockKey('arena', 'base'),
    getUnlockKey('color', 'obsidian'),
    getUnlockKey('material', 'matte_clay'),
    getUnlockKey('energy', 'prism_classic'),
    getUnlockKey('energy', 'cyan_flux'),
    getUnlockKey('enchant', 'arcane_violet'),
    getUnlockKey('codex_enemy', 'tetra_dart'),
  ];
}

export type CosmeticCategory = 'color' | 'material' | 'energy' | 'enchant' | 'style';

export function getCosmeticKey(category: CosmeticCategory, id: string): string {
  return `${category}:${id}`;
}

export function getDefaultOwnedCosmeticKeys(): string[] {
  return [
    getCosmeticKey('color', 'obsidian'),
    getCosmeticKey('material', 'matte_clay'),
    getCosmeticKey('energy', 'prism_classic'),
    getCosmeticKey('energy', 'cyan_flux'),
    getCosmeticKey('enchant', 'arcane_violet'),
    getCosmeticKey('style', 'default'),
  ];
}

const DEFAULT_OWNED_COSMETIC_SET = new Set<string>(getDefaultOwnedCosmeticKeys());

const SKIN_COST_BY_RARITY_LABEL: Record<string, number> = {
  Starter: 0,
  'Classic Glint': 0,
  Common: 400,
  Uncommon: 600,
  Rare: 900,
  'Bi-Color': 1100,
  Prestige: 1300,
  Mythic: 1800,
};

const MATERIAL_SKIN_COSTS: Record<TesseractMaterialId, number> = {
  matte_clay: 0,
  satin_ceramic: 450,
  frosted_quartz: 650,
  brushed_metal: 800,
  anodized_chrome: 1000,
  translucent_crystal: 1150,
  iridescent_prism: 1350,
  obsidian: 1500,
  velvet_carbon: 1700,
  solar_mercury: 1900,
  og_glitch_matrix: 0,
};

export function getCosmeticPolygonCost(category: CosmeticCategory, id: string): number {
  const key = getCosmeticKey(category, id);
  if (DEFAULT_OWNED_COSMETIC_SET.has(key)) return 0;
  if (category === 'color') {
    const def = TESSERACT_COLORS.find((c) => c.id === id);
    if (!def || def.unlockLevel <= 1) return 0;
    return SKIN_COST_BY_RARITY_LABEL[def.rarityLabel] ?? 600;
  }
  if (category === 'material') {
    const def = TESSERACT_MATERIALS.find((m) => m.id === id);
    if (!def || def.unlockLevel <= 1) return 0;
    return MATERIAL_SKIN_COSTS[def.id] ?? 800;
  }
  if (category === 'energy') {
    const def = ENERGY_COLORS.find((e) => e.id === id);
    if (!def || def.unlockLevel <= 1) return 0;
    return SKIN_COST_BY_RARITY_LABEL[def.rarityLabel] ?? 600;
  }
  if (category === 'style') {
    return getMapStyleCost(id);
  }
  const def = ENCHANTMENT_COLORS.find((e) => e.id === id);
  if (!def || def.unlockLevel <= 1) return 0;
  return SKIN_COST_BY_RARITY_LABEL[def.rarityLabel] ?? 600;
}

export function getCosmeticUnlockLevel(category: CosmeticCategory, id: string): number {
  if (category === 'style') return getMapStyleUnlockLevel(id);
  if (category === 'color') return TESSERACT_COLORS.find((c) => c.id === id)?.unlockLevel ?? 1;
  if (category === 'material') return TESSERACT_MATERIALS.find((m) => m.id === id)?.unlockLevel ?? 1;
  if (category === 'energy') return ENERGY_COLORS.find((e) => e.id === id)?.unlockLevel ?? 1;
  return ENCHANTMENT_COLORS.find((e) => e.id === id)?.unlockLevel ?? 1;
}

export function isCosmeticOwned(
  store: PlayerProgressionStore | undefined,
  category: CosmeticCategory,
  id: string
): boolean {
  const key = getCosmeticKey(category, id);
  if (DEFAULT_OWNED_COSMETIC_SET.has(key)) return true;
  if (!store || !Array.isArray(store.purchasedCosmetics)) return false;
  return store.purchasedCosmetics.includes(key);
}

export function purchaseCosmetic(
  progStore: PlayerProgressionStore,
  meritStore: MeritStore,
  category: CosmeticCategory,
  id: string,
  missionTier?: number
): { progressionStore: PlayerProgressionStore; meritStore: MeritStore; bought: boolean; cost: number } {
  const unlockLevel = getCosmeticUnlockLevel(category, id);
  const effectiveLevel =
    missionTier !== undefined
      ? getCompatLevelForMissionTier(missionTier)
      : progStore.missionTier !== undefined
        ? getCompatLevelForMissionTier(progStore.missionTier)
        : progStore.level;
  if (effectiveLevel < unlockLevel) {
    return { progressionStore: progStore, meritStore, bought: false, cost: 0 };
  }
  if (isCosmeticOwned(progStore, category, id)) {
    return { progressionStore: progStore, meritStore, bought: false, cost: 0 };
  }
  const isOgOnly =
    (category === 'style' && id === 'og_glitch_matrix') ||
    (category === 'material' && id === 'og_glitch_matrix') ||
    (category === 'energy' && id === 'og_matrix_glow');
  if (isOgOnly) {
    return { progressionStore: progStore, meritStore, bought: false, cost: 0 };
  }
  const cost = getCosmeticPolygonCost(category, id);
  if (meritStore.killBank < cost) {
    return { progressionStore: progStore, meritStore, bought: false, cost };
  }
  const key = getCosmeticKey(category, id);
  const ownedSet = new Set<string>([
    ...getDefaultOwnedCosmeticKeys(),
    ...(progStore.purchasedCosmetics ?? []),
    key,
  ]);
  const nextProg: PlayerProgressionStore = {
    ...progStore,
    purchasedCosmetics: Array.from(ownedSet),
    ...(category === 'color' ? { selectedTesseractColor: id as TesseractColorId } : {}),
    ...(category === 'material' ? { selectedTesseractMaterial: id as TesseractMaterialId } : {}),
    ...(category === 'energy' ? { selectedEnergyColor: id as EnergyColorId } : {}),
    ...(category === 'style' ? { selectedMapStyle: id as MapStyleId } : {}),
    ...(category === 'enchant'
      ? { selectedEnchantColor: id as EnchantmentColorId, enchantEnabled: true }
      : {}),
  };
  const savedProg = saveProgressionStore(nextProg);
  const nextMerit: MeritStore = {
    ...meritStore,
    killBank: meritStore.killBank - cost,
  };
  return { progressionStore: savedProg, meritStore: nextMerit, bought: true, cost };
}

export function getTotalSkinsPolygonCost(): {
  colors: number;
  materials: number;
  energies: number;
  enchants: number;
  total: number;
} {
  let colors = 0;
  let materials = 0;
  let energies = 0;
  let enchants = 0;
  for (const c of TESSERACT_COLORS) colors += getCosmeticPolygonCost('color', c.id);
  for (const m of TESSERACT_MATERIALS) materials += getCosmeticPolygonCost('material', m.id);
  for (const e of ENERGY_COLORS) energies += getCosmeticPolygonCost('energy', e.id);
  for (const ench of ENCHANTMENT_COLORS) enchants += getCosmeticPolygonCost('enchant', ench.id);
  return {
    colors,
    materials,
    energies,
    enchants,
    total: colors + materials + energies + enchants,
  };
}

export const OVERDRIVE_XP_STEP = 60_000;

/**
 * 6-phase "Sawtooth / Arena Wall" account XP curve (~50-100 runs, ~6h-9h total):
 * - Phase 1 (Arena 0 x1, Lv.1->15, approachable):     36,260 XP (~6-8 runs)
 * - Phase 2 (Arena 1 x3, Lv.15->25, 1st Hard Wall):   76,900 XP (~8-10 runs; 27+ runs if camping A0!)
 * - Phase 3 (Arena 1 x3, Lv.25->38, Snowball):       163,800 XP (~8-10 strong 8-11m runs)
 * - Phase 4 (Arena 2 x6, Lv.38->60, Meta Shift):     501,050 XP (~16-20 runs)
 * - Phase 5 (Arena 3 x9, Lv.60->85, Abyss):        1,000,000 XP (~18-22 runs)
 * - Phase 6 (Arena 4 x12, Lv.85->100, Endgame):      927,000 XP (~10-14 runs)
 * Total Lv.1 -> 100 = 2,705,010 XP.
 */
export function xpForNextLevel(level: number): number {
  if (level >= MAX_ACCOUNT_LEVEL) return OVERDRIVE_XP_STEP;
  const l = Math.max(1, Math.floor(level));
  if (l < 15) return Math.round(900 + (l - 1) * 260);
  if (l < 25) return Math.round(5800 + (l - 15) * 420);
  if (l < 38) return Math.round(10500 + (l - 25) * 350);
  if (l < 60) return Math.round(17000 + (l - 38) * 550);
  if (l < 85) return Math.round(31000 + (l - 60) * 750);
  return Math.round(52000 + (l - 85) * 1400);
}

export function getTotalXpForLevel(targetLevel: number): number {
  const clamped = Math.max(1, Math.min(MAX_ACCOUNT_LEVEL, Math.floor(targetLevel)));
  let sum = 0;
  for (let lvl = 1; lvl < clamped; lvl++) {
    sum += xpForNextLevel(lvl);
  }
  return sum;
}

export function computeLevelProgress(totalXp: number): {
  level: number;
  xpIntoLevel: number;
  xpNeeded: number;
  pct: number;
  isOverdrive: boolean;
  overdriveTier: number;
  totalXp: number;
  nextThresholdXp: number;
} {
  const cleanTotal = Math.max(0, Math.floor(totalXp));
  let rem = cleanTotal;
  let lvl = 1;
  while (lvl < MAX_ACCOUNT_LEVEL) {
    const req = xpForNextLevel(lvl);
    if (rem < req) {
      return {
        level: lvl,
        xpIntoLevel: rem,
        xpNeeded: req,
        pct: Math.min(100, Math.max(0, (rem / req) * 100)),
        isOverdrive: false,
        overdriveTier: 0,
        totalXp: cleanTotal,
        nextThresholdXp: cleanTotal - rem + req,
      };
    }
    rem -= req;
    lvl++;
  }
  const overdriveTier = Math.floor(rem / OVERDRIVE_XP_STEP);
  const xpIntoBracket = rem % OVERDRIVE_XP_STEP;
  const base100 = cleanTotal - rem;
  const nextThresholdXp = base100 + (overdriveTier + 1) * OVERDRIVE_XP_STEP;
  return {
    level: MAX_ACCOUNT_LEVEL,
    xpIntoLevel: xpIntoBracket,
    xpNeeded: OVERDRIVE_XP_STEP,
    pct: Math.min(100, Math.max(0, (xpIntoBracket / OVERDRIVE_XP_STEP) * 100)),
    isOverdrive: true,
    overdriveTier,
    totalXp: cleanTotal,
    nextThresholdXp,
  };
}

export function createDefaultProgressionStore(): PlayerProgressionStore {
  return {
    totalXp: 0,
    level: 1,
    missionTier: 0,
    selectedTesseractColor: 'obsidian',
    selectedTesseractMaterial: 'matte_clay',
    selectedEnergyColor: 'prism_classic',
    selectedArena: 'base',
    selectedMapStyle: 'default',
    enchantEnabled: false,
    selectedEnchantColor: 'arcane_violet',
    seenUnlockIds: getBaselineStarterSeenKeys(),
    claimedRoadmapLevels: [],
    purchasedCosmetics: getDefaultOwnedCosmeticKeys(),
    claimedNewsIds: [],
    seenNewsIds: [],
  };
}

export function loadProgressionStore(): PlayerProgressionStore {
  try {
    const raw = localStorage.getItem(PROGRESSION_STORAGE_KEY);
    if (!raw) return createDefaultProgressionStore();
    const parsed = JSON.parse(raw) as Partial<PlayerProgressionStore>;
    const totalXp = Math.max(0, Math.floor(Number(parsed.totalXp) || 0));
    const { level } = computeLevelProgress(totalXp);
    const missionTier =
      parsed.missionTier !== undefined
        ? Math.max(0, Math.min(MAX_MISSION_TIER, Math.floor(Number(parsed.missionTier) || 0)))
        : 0;

    const purchasedSet = new Set<string>(getDefaultOwnedCosmeticKeys());
    if (Array.isArray(parsed.purchasedCosmetics)) {
      for (const k of parsed.purchasedCosmetics) {
        if (typeof k === 'string') purchasedSet.add(k);
      }
    }

    const tesseractColorValid = TESSERACT_COLORS.some(
      (c) =>
        c.id === parsed.selectedTesseractColor &&
        purchasedSet.has(getCosmeticKey('color', c.id))
    )
      ? (parsed.selectedTesseractColor as TesseractColorId)
      : 'obsidian';

    const tesseractMaterialValid = TESSERACT_MATERIALS.some(
      (m) =>
        m.id === parsed.selectedTesseractMaterial &&
        purchasedSet.has(getCosmeticKey('material', m.id))
    )
      ? (parsed.selectedTesseractMaterial as TesseractMaterialId)
      : 'matte_clay';

    const colorValid = ENERGY_COLORS.some(
      (c) =>
        c.id === parsed.selectedEnergyColor &&
        purchasedSet.has(getCosmeticKey('energy', c.id))
    )
      ? (parsed.selectedEnergyColor as EnergyColorId)
      : 'prism_classic';

    const effectiveArenaCheckLevel =
      parsed.missionTier !== undefined ? getCompatLevelForMissionTier(missionTier) : level;
    const arenaValid = SPAWN_ARENAS.some(
      (a) => a.id === parsed.selectedArena && effectiveArenaCheckLevel >= a.unlockLevel
    )
      ? (parsed.selectedArena as SpawnArenaId)
      : 'base';

    const mapStyleValid = MAP_STYLES.some(
      (s) =>
        s.id === parsed.selectedMapStyle &&
        (s.id === 'default' || purchasedSet.has(getCosmeticKey('style', s.id)))
    )
      ? (parsed.selectedMapStyle as MapStyleId)
      : 'default';

    const enchantColorValid = ENCHANTMENT_COLORS.some(
      (e) =>
        e.id === parsed.selectedEnchantColor &&
        purchasedSet.has(getCosmeticKey('enchant', e.id))
    )
      ? (parsed.selectedEnchantColor as EnchantmentColorId)
      : 'arcane_violet';

    const seenSet = new Set<string>(
      Array.isArray(parsed.seenUnlockIds)
        ? parsed.seenUnlockIds.filter((s): s is string => typeof s === 'string')
        : getBaselineStarterSeenKeys()
    );
    for (const baseKey of getBaselineStarterSeenKeys()) {
      seenSet.add(baseKey);
    }

    const claimedLevels = Array.isArray(parsed.claimedRoadmapLevels)
      ? Array.from(
          new Set(
            parsed.claimedRoadmapLevels
              .map((n) => Math.floor(Number(n)))
              .filter((n) => Number.isFinite(n) && n >= 1 && n <= MAX_ACCOUNT_LEVEL)
          )
        ).sort((a, b) => a - b)
      : [];

    const claimedNewsIds = Array.isArray(parsed.claimedNewsIds)
      ? Array.from(new Set(parsed.claimedNewsIds.filter((s): s is string => typeof s === 'string')))
      : [];

    const seenNewsIds = Array.isArray(parsed.seenNewsIds)
      ? Array.from(new Set(parsed.seenNewsIds.filter((s): s is string => typeof s === 'string')))
      : [];

    return {
      totalXp,
      level,
      missionTier,
      selectedTesseractColor: tesseractColorValid,
      selectedTesseractMaterial: tesseractMaterialValid,
      selectedEnergyColor: colorValid,
      selectedArena: arenaValid,
      selectedMapStyle: mapStyleValid,
      selectedTitleId:
        typeof parsed.selectedTitleId === 'string' &&
        (parsed.selectedTitleId === 'og_glitch'
          ? purchasedSet.has('title:og_glitch')
          : true)
          ? (parsed.selectedTitleId as PlayerTitleId)
          : 'initiate',
      selectedBannerColorId:
        typeof parsed.selectedBannerColorId === 'string' &&
        (parsed.selectedBannerColorId === 'og_matrix'
          ? purchasedSet.has('banner:og_matrix')
          : true)
          ? (parsed.selectedBannerColorId as PlayerBannerColorId)
          : 'obsidian',
      enchantEnabled: Boolean(parsed.enchantEnabled),
      selectedEnchantColor: enchantColorValid,
      seenUnlockIds: Array.from(seenSet),
      claimedRoadmapLevels: claimedLevels,
      purchasedCosmetics: Array.from(purchasedSet),
      claimedNewsIds,
      seenNewsIds,
    };
  } catch {
    return createDefaultProgressionStore();
  }
}

export function saveProgressionStore(store: PlayerProgressionStore): PlayerProgressionStore {
  if (isDebugSandboxActive()) return store;
  try {
    localStorage.setItem(PROGRESSION_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
  return store;
}

export function markUnlockKeysSeen(
  store: PlayerProgressionStore,
  keys: string[]
): PlayerProgressionStore {
  if (keys.length === 0) return store;
  const existing = new Set(store.seenUnlockIds);
  let changed = false;
  for (const k of keys) {
    if (!existing.has(k)) {
      existing.add(k);
      changed = true;
    }
  }
  if (!changed) return store;
  return saveProgressionStore({
    ...store,
    seenUnlockIds: Array.from(existing),
  });
}

export function syncProgressionWithMissionTier(
  store: PlayerProgressionStore,
  completedTier: number
): PlayerProgressionStore {
  const cleanTier = Math.max(0, Math.min(MAX_MISSION_TIER, Math.floor(completedTier)));
  const compatLevel = getCompatLevelForMissionTier(cleanTier);
  const compatMinXp = getTotalXpForLevel(compatLevel);
  // Keep totalXp monotonically non-decreasing for Firestore rules consistency
  const nextTotalXp = Math.max(store.totalXp, compatMinXp);
  const { level: syncedLevel } = computeLevelProgress(nextTotalXp);
  if (
    store.missionTier === cleanTier &&
    store.totalXp === nextTotalXp &&
    store.level === syncedLevel
  ) {
    return store;
  }
  return saveProgressionStore({
    ...store,
    missionTier: cleanTier,
    totalXp: nextTotalXp,
    level: syncedLevel,
  });
}

export function grantLevel100Progression(store: PlayerProgressionStore): PlayerProgressionStore {
  return saveProgressionStore({
    ...store,
    missionTier: MAX_MISSION_TIER,
    totalXp: getTotalXpForLevel(MAX_ACCOUNT_LEVEL),
    level: MAX_ACCOUNT_LEVEL,
  });
}

const STAR_DIFFICULTY_XP_MULT: Record<number, number> = {
  1: 0.55,
  2: 0.75,
  3: 1.0,
  4: 1.15,
  5: 1.3,
};

const ARENA_RUN_XP_SOFT_CAP: Record<SpawnArenaId, number> = {
  base: 12_000,            // Arena 0 (x1, Lv.1->15 = 36,260 XP): hard cap under Lv.15 prevents Arena 1 skip
  fog_desert: 24_000,      // Arena 1 (x3, Lv.15->35 = 197,650 XP): prevents 3-run blitz, targets ~7-11 runs
  columns_zone: 46_000,    // Arena 2 (x6, Lv.35->60 = 544,100 XP): targets ~11-15 runs
  abyss: 72_000,           // Arena 3 (x9, Lv.60->85 = 1,000,000 XP): targets ~13-17 runs
  colossal_island: 98_000, // Arena 4 (x12, Lv.85->100 = 927,000 XP): targets ~9-12 runs
  hourglass_sanctum: 115_000, // Arena 5 (Les Sabliers — 100% Elite Time Guardians)
};

export function awardRunXp(
  store: PlayerProgressionStore,
  params: {
    kills: number;
    elapsedSec: number;
    bossesDefeated: number;
    inRunLevel: number;
    difficultyStars: number;
    arenaId?: SpawnArenaId;
    regime?: 'swarm' | 'elite' | 'chaos';
  }
): { nextStore: PlayerProgressionStore; breakdown: RunXpBreakdown } {
  const arenaId = params.arenaId ?? store.selectedArena ?? 'base';
  const arenaXpMult = getArenaAccountXpMult(arenaId);
  const arenaXpPct = getArenaAccountXpPct(arenaId);

  // Diminishing returns beyond 15 min (0-15m: 100%, 15-25m: 50%, >25m: 25%)
  const rawSec = Math.max(0, params.elapsedSec);
  const effSec =
    rawSec <= 900
      ? rawSec
      : rawSec <= 1500
        ? 900 + (rawSec - 900) * 0.5
        : 900 + 300 + (rawSec - 1500) * 0.25;
  const drRatio = rawSec > 0 ? effSec / rawSec : 1;

  const clampedStars = Math.max(1, Math.min(5, Math.round(params.difficultyStars)));
  const diffMult = STAR_DIFFICULTY_XP_MULT[clampedStars] ?? 1.0;

  // Regime balancing: curb Swarm x2 XP spike, reward Elite++
  const regimeKillsMult =
    params.regime === 'swarm' ? 0.72 : params.regime === 'elite' ? 1.25 : 1.0;

  const effKills = Math.max(0, params.kills) * drRatio * regimeKillsMult;
  const effBosses = Math.max(0, params.bossesDefeated) * drRatio;

  const rawXp =
    effKills * 1.15 +
    effSec * 1.45 +
    effBosses * 180 +
    Math.max(0, params.inRunLevel - 1) * 22;
  const baseXpEarned = Math.max(0, Math.round(rawXp * 1.0 * diffMult));
  const uncappedArenaXp = Math.max(0, Math.round(baseXpEarned * arenaXpMult));
  // Per-arena soft-caps preserve the Sawtooth / Arena Wall pacing across all 5 arenas:
  // - Arena 0 under Lv.15: strict 12,000 cap (no single run skips Arena 1)
  // - Arena 1+ (and camping lower arenas): 100% up to soft-cap, 18% diminishing returns above
  const arenaCap = ARENA_RUN_XP_SOFT_CAP[arenaId] ?? 12_000;
  const xpEarned =
    arenaId === 'base' && store.level < 15
      ? Math.min(arenaCap, uncappedArenaXp)
      : uncappedArenaXp <= arenaCap
        ? uncappedArenaXp
        : Math.round(arenaCap + (uncappedArenaXp - arenaCap) * 0.18);

  const oldLevel = store.level;
  const totalXp = store.totalXp + xpEarned;
  const { level: newLevel } = computeLevelProgress(totalXp);

  const unlockedStarters = FIVE_STARTER_WEAPONS.filter((w) => {
    const req = STARTER_UNLOCK_LEVELS[w];
    return oldLevel < req && newLevel >= req;
  });
  const unlockedArenas = SPAWN_ARENAS.filter(
    (a) => oldLevel < a.unlockLevel && newLevel >= a.unlockLevel
  ).map((a) => a.id);
  const unlockedColors = TESSERACT_COLORS.filter(
    (c) => oldLevel < c.unlockLevel && newLevel >= c.unlockLevel
  ).map((c) => c.id);
  const unlockedMaterials = TESSERACT_MATERIALS.filter(
    (m) => oldLevel < m.unlockLevel && newLevel >= m.unlockLevel
  ).map((m) => m.id);
  const unlockedEnergies = ENERGY_COLORS.filter(
    (e) => oldLevel < e.unlockLevel && newLevel >= e.unlockLevel
  ).map((e) => e.id);
  const unlockedEnchants = ENCHANTMENT_COLORS.filter(
    (e) => oldLevel < e.unlockLevel && newLevel >= e.unlockLevel
  ).map((e) => e.id);
  const unlockedConstellations = (
    Object.keys(CONSTELLATION_UNLOCK_LEVELS) as MeritSkillId[]
  ).filter(
    (id) =>
      oldLevel < CONSTELLATION_UNLOCK_LEVELS[id] && newLevel >= CONSTELLATION_UNLOCK_LEVELS[id]
  );

  const nextStore = saveProgressionStore({
    ...store,
    totalXp,
    level: newLevel,
  });

  return {
    nextStore,
    breakdown: {
      xpEarned,
      baseXpEarned,
      arenaId,
      arenaXpMult,
      arenaXpPct,
      oldLevel,
      newLevel,
      unlockedStarters,
      unlockedArenas,
      unlockedColors,
      unlockedMaterials,
      unlockedEnergies,
      unlockedEnchants,
      unlockedConstellations,
    },
  };
}

export function awardCodexBonusXp(
  store: PlayerProgressionStore,
  xpGain: number
): PlayerProgressionStore {
  const cleanGain = Math.max(0, Math.round(xpGain));
  if (cleanGain <= 0) return store;
  const totalXp = store.totalXp + cleanGain;
  const { level: newLevel } = computeLevelProgress(totalXp);
  return saveProgressionStore({
    ...store,
    totalXp,
    level: newLevel,
  });
}

export interface UnseenUnlockInfo {
  unseenKeys: Set<string>;
  starterKeys: string[];
  arenaKeys: string[];
  hypercubeKeys: string[];
  forgeKeys: string[];
  constellationKeys: string[];
  codexEntityKeys: string[];
  codexAwakenKeys: string[];
  codexSynergyKeys: string[];
  codexTotalKeys: string[];
  allLevelKeys: string[];
  startersCount: number;
  arenasCount: number;
  hypercubeCount: number;
  forgeCount: number;
  constellationsCount: number;
  codexEntitiesCount: number;
  codexArsenalCount: number;
  codexTotalCount: number;
  roadmapCount: number;
}

export function computeUnseenUnlockInfo(
  store: PlayerProgressionStore,
  codex: CodexStore,
  missionTierOverride?: number
): UnseenUnlockInfo {
  const seen = new Set(store.seenUnlockIds);
  const unseenKeys = new Set<string>();
  const effectiveLevel =
    missionTierOverride !== undefined
      ? getCompatLevelForMissionTier(missionTierOverride)
      : store.missionTier !== undefined
        ? getCompatLevelForMissionTier(store.missionTier)
        : store.level;

  const starterKeys: string[] = [];
  for (const w of FIVE_STARTER_WEAPONS) {
    if (effectiveLevel >= STARTER_UNLOCK_LEVELS[w]) {
      const k = getUnlockKey('starter', w);
      if (!seen.has(k)) {
        starterKeys.push(k);
        unseenKeys.add(k);
      }
    }
  }

  const arenaKeys: string[] = [];
  for (const a of SPAWN_ARENAS) {
    if (effectiveLevel >= a.unlockLevel) {
      const k = getUnlockKey('arena', a.id);
      if (!seen.has(k)) {
        arenaKeys.push(k);
        unseenKeys.add(k);
      }
    }
  }

  const hypercubeKeys: string[] = [];
  for (const c of TESSERACT_COLORS) {
    if (effectiveLevel >= c.unlockLevel) {
      const k = getUnlockKey('color', c.id);
      if (!seen.has(k)) {
        hypercubeKeys.push(k);
        unseenKeys.add(k);
      }
    }
  }
  for (const m of TESSERACT_MATERIALS) {
    if (effectiveLevel >= m.unlockLevel) {
      const k = getUnlockKey('material', m.id);
      if (!seen.has(k)) {
        hypercubeKeys.push(k);
        unseenKeys.add(k);
      }
    }
  }
  for (const e of ENERGY_COLORS) {
    if (effectiveLevel >= e.unlockLevel) {
      const k = getUnlockKey('energy', e.id);
      if (!seen.has(k)) {
        hypercubeKeys.push(k);
        unseenKeys.add(k);
      }
    }
  }
  for (const ench of ENCHANTMENT_COLORS) {
    if (effectiveLevel >= ench.unlockLevel) {
      const k = getUnlockKey('enchant', ench.id);
      if (!seen.has(k)) {
        hypercubeKeys.push(k);
        unseenKeys.add(k);
      }
    }
  }

  const constellationKeys: string[] = [];
  for (const skillId of Object.keys(CONSTELLATION_UNLOCK_LEVELS) as MeritSkillId[]) {
    if (effectiveLevel >= CONSTELLATION_UNLOCK_LEVELS[skillId]) {
      const k = getUnlockKey('constellation', skillId);
      if (!seen.has(k)) {
        constellationKeys.push(k);
        unseenKeys.add(k);
      }
    }
  }

  const codexEntityKeys: string[] = [];
  for (const kind of codex.discoveredEnemies) {
    const k = getUnlockKey('codex_enemy', kind);
    if (!seen.has(k)) {
      codexEntityKeys.push(k);
      unseenKeys.add(k);
    }
  }

  const codexAwakenKeys: string[] = [];
  for (const w of codex.awakenedWeapons) {
    const k = getUnlockKey('codex_awaken', w);
    if (!seen.has(k)) {
      codexAwakenKeys.push(k);
      unseenKeys.add(k);
    }
  }

  const codexSynergyKeys: string[] = [];
  for (const s of codex.discoveredSynergies) {
    const k = getUnlockKey('codex_synergy', s);
    if (!seen.has(k)) {
      codexSynergyKeys.push(k);
      unseenKeys.add(k);
    }
  }

  const forgeKeys = [...arenaKeys, ...hypercubeKeys];
  const codexTotalKeys = [...codexEntityKeys, ...codexAwakenKeys, ...codexSynergyKeys];
  const allLevelKeys = [...starterKeys, ...forgeKeys, ...constellationKeys];

  return {
    unseenKeys,
    starterKeys,
    arenaKeys,
    hypercubeKeys,
    forgeKeys,
    constellationKeys,
    codexEntityKeys,
    codexAwakenKeys,
    codexSynergyKeys,
    codexTotalKeys,
    allLevelKeys,
    startersCount: starterKeys.length,
    arenasCount: arenaKeys.length,
    hypercubeCount: hypercubeKeys.length,
    forgeCount: forgeKeys.length,
    constellationsCount: constellationKeys.length,
    codexEntitiesCount: codexEntityKeys.length,
    codexArsenalCount: codexAwakenKeys.length + codexSynergyKeys.length,
    codexTotalCount: codexTotalKeys.length,
    roadmapCount: allLevelKeys.length,
  };
}

export type RoadmapItemKind =
  | 'starter'
  | 'arena'
  | 'color'
  | 'material'
  | 'energy'
  | 'enchant'
  | 'constellation';

export interface RoadmapMilestoneItem {
  unlockKey: string;
  kind: RoadmapItemKind;
  id: string;
  title: string;
  subtitle: string;
  categoryLabel: string;
  unlockLevel: number;
  accentCss?: string;
  swatchGradient?: string;
  isRainbow?: boolean;
}

export interface RoadmapMilestoneTier {
  level: number;
  items: RoadmapMilestoneItem[];
}

const STARTER_DISPLAY_NAMES: Record<WeaponId, string> = {
  lance: 'Vector Lance',
  laser: 'Collimated Ray',
  orbit: 'Orbiting Satellites',
  familiar: 'Sentinel Drone',
  disc: 'Ricochet Saw Disc',
  arc: 'Voltaic Arc',
  quake: 'Shockwave',
  mortar: 'Monolith Drop',
  pylon: 'Tesla Pylon',
  scythe: 'Portable Barrier',
  vortex: 'Singularity',
  whip: 'Fracture Whip',
  trail: 'Voronoi Wake',
  star_boomerang: 'Stellated Shuriken',
  tesseract_mines: 'Hypercube Mines',
  pendulum: 'Foucault Pendulum',
  diapason: 'Fractal Diapason',
  guillotine: 'Orthogonal Guillotine',
  minkowski: 'Minkowski Mirror',
  prism_array: 'Refraction Prism',
  hyperfold: 'Spatial Fold',
  solar_beam: 'Solar Concentration',
  kaleideod: 'KaleideoD',
  barrier_3d: '3D Barrier',
  cube_volley: 'Cubic Volley',
};

const CONSTELLATION_DISPLAY_NAMES: Record<MeritSkillId, string> = {
  vitality: 'Châssis Intégral',
  might: 'Vecteur de Rupture',
  haste: 'Métronome 4D',
  velocity: 'Élan Géodésique',
  amplitude: 'Horizon Étendu',
  compression: 'Noyau Compact',
  siphon: 'Puits d’Attraction',
  pact_swarm: 'Loi de Prolifération',
  pact_ascension: 'Décret des Anomalies',
  pact_void: 'Serment du Monolithe',
};

// Smooth strictly-increasing exponential curve across all 54 roadmap tiers:
//   Lv.1 = 360, Lv.10 = 530, Lv.25 = 1,020, Lv.50 = 3,070, Lv.75 = 9,230, Lv.100 = 27,720
//   EXACT SUM = 300,000 Polygons!
export function getRoadmapTierPolygonReward(level: number): number {
  const lv = Math.max(1, Math.min(MAX_ACCOUNT_LEVEL, Math.floor(level)));
  if (lv === MAX_ACCOUNT_LEVEL) return 27720;
  return Math.round((339.975173 * Math.pow(1.045, lv)) / 10) * 10;
}

export function getClaimableRoadmapLevels(store: PlayerProgressionStore): number[] {
  const claimed = new Set(store.claimedRoadmapLevels ?? []);
  const tiers = getRoadmapMilestones();
  const out: number[] = [];
  for (const tier of tiers) {
    if (tier.level <= store.level && !claimed.has(tier.level)) {
      out.push(tier.level);
    }
  }
  return out;
}

export function markRoadmapLevelsClaimed(
  store: PlayerProgressionStore,
  levels: number[]
): { store: PlayerProgressionStore; polygonsEarned: number; claimedNow: number[] } {
  const claimed = new Set(store.claimedRoadmapLevels ?? []);
  const validTierLevels = new Set(getRoadmapMilestones().map((t) => t.level));
  let polygonsEarned = 0;
  const claimedNow: number[] = [];

  for (const lv of levels) {
    if (lv <= store.level && validTierLevels.has(lv) && !claimed.has(lv)) {
      claimed.add(lv);
      claimedNow.push(lv);
      polygonsEarned += getRoadmapTierPolygonReward(lv);
    }
  }

  if (claimedNow.length === 0) {
    return { store, polygonsEarned: 0, claimedNow: [] };
  }

  const saved = saveProgressionStore({
    ...store,
    claimedRoadmapLevels: Array.from(claimed).sort((a, b) => a - b),
  });
  return { store: saved, polygonsEarned, claimedNow };
}

export function getRoadmapMilestones(): RoadmapMilestoneTier[] {
  const byLevel = new Map<number, RoadmapMilestoneItem[]>();
  const pushItem = (item: RoadmapMilestoneItem) => {
    const arr = byLevel.get(item.unlockLevel) ?? [];
    arr.push(item);
    byLevel.set(item.unlockLevel, arr);
  };

  for (const w of FIVE_STARTER_WEAPONS) {
    const lvl = STARTER_UNLOCK_LEVELS[w];
    pushItem({
      unlockKey: getUnlockKey('starter', w),
      kind: 'starter',
      id: w,
      title: STARTER_DISPLAY_NAMES[w],
      subtitle: 'Starter weapon slot',
      categoryLabel: 'Weapon',
      unlockLevel: lvl,
    });
  }

  for (const a of SPAWN_ARENAS) {
    pushItem({
      unlockKey: getUnlockKey('arena', a.id),
      kind: 'arena',
      id: a.id,
      title: a.name,
      subtitle: a.difficultyBadge,
      categoryLabel: 'Arena',
      unlockLevel: a.unlockLevel,
      accentCss: a.accentCss,
    });
  }

  for (const skillId of Object.keys(CONSTELLATION_UNLOCK_LEVELS) as MeritSkillId[]) {
    const lvl = CONSTELLATION_UNLOCK_LEVELS[skillId];
    pushItem({
      unlockKey: getUnlockKey('constellation', skillId),
      kind: 'constellation',
      id: skillId,
      title: CONSTELLATION_DISPLAY_NAMES[skillId],
      subtitle: skillId.startsWith('pact_') ? 'Astral pact star' : 'Core constellation star',
      categoryLabel: 'Constellation',
      unlockLevel: lvl,
      accentCss: skillId.startsWith('pact_') ? '#7C3AED' : '#0284C7',
    });
  }

  for (const c of TESSERACT_COLORS) {
    pushItem({
      unlockKey: getUnlockKey('color', c.id),
      kind: 'color',
      id: c.id,
      title: c.name,
      subtitle: `${c.rarityLabel} skin pigment`,
      categoryLabel: 'Skin',
      unlockLevel: c.unlockLevel,
      accentCss: c.css,
    });
  }

  for (const m of TESSERACT_MATERIALS) {
    pushItem({
      unlockKey: getUnlockKey('material', m.id),
      kind: 'material',
      id: m.id,
      title: m.name,
      subtitle: m.subtitle,
      categoryLabel: 'Material',
      unlockLevel: m.unlockLevel,
      swatchGradient: m.swatchGradient,
    });
  }

  for (const e of ENERGY_COLORS) {
    pushItem({
      unlockKey: getUnlockKey('energy', e.id),
      kind: 'energy',
      id: e.id,
      title: e.name,
      subtitle: 'Refraction energy hue',
      categoryLabel: 'Energy',
      unlockLevel: e.unlockLevel,
      accentCss: e.css,
    });
  }

  for (const ench of ENCHANTMENT_COLORS) {
    pushItem({
      unlockKey: getUnlockKey('enchant', ench.id),
      kind: 'enchant',
      id: ench.id,
      title: ench.name,
      subtitle: `${ench.rarityLabel} enchantment shimmer`,
      categoryLabel: 'Enchant',
      unlockLevel: ench.unlockLevel,
      accentCss: ench.css,
      swatchGradient: ench.swatchGradient,
      isRainbow: ench.isRainbow,
    });
  }

  return Array.from(byLevel.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([level, items]) => ({ level, items }));
}

export function isConstellationSkillUnlocked(
  skillId: MeritSkillId,
  accountLevel: number
): boolean {
  return accountLevel >= CONSTELLATION_UNLOCK_LEVELS[skillId];
}

export function isStarterWeaponUnlocked(weaponId: WeaponId, accountLevel: number): boolean {
  return accountLevel >= STARTER_UNLOCK_LEVELS[weaponId];
}

export function getEnergyColorDef(id: EnergyColorId): EnergyColorDef {
  return ENERGY_COLORS.find((c) => c.id === id) ?? ENERGY_COLORS[0];
}

export function getTesseractColorDef(id: TesseractColorId): TesseractColorDef {
  return TESSERACT_COLORS.find((c) => c.id === id) ?? TESSERACT_COLORS[0];
}

export function getTesseractMaterialDef(id: TesseractMaterialId): TesseractMaterialDef {
  return TESSERACT_MATERIALS.find((m) => m.id === id) ?? TESSERACT_MATERIALS[0];
}

export function getEnchantmentColorDef(id: EnchantmentColorId): EnchantmentColorDef {
  return ENCHANTMENT_COLORS.find((e) => e.id === id) ?? ENCHANTMENT_COLORS[0];
}

export function getSpawnArenaDef(id: SpawnArenaId): SpawnArenaDef {
  return SPAWN_ARENAS.find((a) => a.id === id) ?? SPAWN_ARENAS[0];
}

export interface LocalizedArenaDef {
  id: SpawnArenaId;
  name: string;
  subtitle: string;
  mechanicHint: string;
  passiveSummary: string;
  eventLabel: string;
  difficultyBadge: string;
  collisionSummary: string;
  terrainVarsSummary: string;
}

export function getLocalizedArenaDef(id: SpawnArenaId, lang: 'fr' | 'en'): LocalizedArenaDef {
  const def = getSpawnArenaDef(id);
  if (lang === 'en') {
    return {
      id: def.id,
      name: def.nameEn,
      subtitle: def.subtitleEn,
      mechanicHint: def.mechanicHintEn,
      passiveSummary: def.passiveSummaryEn,
      eventLabel: def.eventLabelEn,
      difficultyBadge: def.difficultyBadgeEn,
      collisionSummary: def.collisionSummaryEn,
      terrainVarsSummary: def.terrainVarsSummaryEn,
    };
  }
  return {
    id: def.id,
    name: def.name,
    subtitle: def.subtitle,
    mechanicHint: def.mechanicHint,
    passiveSummary: def.passiveSummary,
    eventLabel: def.eventLabel,
    difficultyBadge: def.difficultyBadge,
    collisionSummary: def.collisionSummary,
    terrainVarsSummary: def.terrainVarsSummary,
  };
}

export function localizeArenaName(id: SpawnArenaId, lang: 'fr' | 'en'): string {
  const def = getSpawnArenaDef(id);
  return lang === 'en' ? def.nameEn : def.name;
}

const INTRO_COMPLETED_STORAGE_KEY = 'magic_geometry_intro_completed_v1';

export function hasCompletedIntro(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return localStorage.getItem(INTRO_COMPLETED_STORAGE_KEY) === 'true';
  } catch {
    return true;
  }
}

export function markIntroCompleted(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(INTRO_COMPLETED_STORAGE_KEY, 'true');
  } catch {
    // Ignore storage quota errors
  }
}

export function clearIntroCompleted(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(INTRO_COMPLETED_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function clearAllAccountDataStorage(): void {
  if (typeof window === 'undefined') return;
  const keys = [
    PROGRESSION_STORAGE_KEY,
    LEGACY_PROGRESSION_STORAGE_KEY_V2,
    LEGACY_PROGRESSION_STORAGE_KEY,
    INTRO_COMPLETED_STORAGE_KEY,
    'hyperplan_monolith_career_v1',
    'hyperplan_monolith_codex_v2',
    'hyperplan_merits_v1',
    'magic_geometry_merits_v1',
    'magic_geometry_weapon_tree_v1',
    'magic_geometry_missions_v1',
    'magic_geometry_seen_unlocked_keys_v1',
    'magic_geometry_unseen_unlocks',
    'magic_geometry_screenshake',
    'mg_master_volume',
    'mg_sfx_volume',
    'MAGIC_GEOMETRY_PROGRESSION',
    'MAGIC_GEOMETRY_CAREER',
    'MAGIC_GEOMETRY_CODEX',
    'MAGIC_GEOMETRY_MERITS',
  ];
  for (const k of keys) {
    try {
      localStorage.removeItem(k);
    } catch {
      // Ignore storage errors
    }
  }
}

export interface KillProgressionTierDef {
  tier: number;
  requiredKills: number;
  polygonReward: number;
  titleFr: string;
  titleEn: string;
  bonusKind: 'polygon' | 'damage' | 'max_hp' | 'speed' | 'crit' | 'apex';
  bonusValue: number; // fraction e.g. 0.05 = +5%
  bonusLabelFr: string;
  bonusLabelEn: string;
}

/**
 * Bonus Career Kill credit awarded per Boss or Elite Time Guardian defeated.
 * Keeps the 5k -> 1M career kill ladder equally achievable via high-tier boss hunts
 * and the 100%-Elite Time Guardians arena (which spawns 3-5 elites rather than hordes).
 */
export const BOSS_CAREER_KILL_BONUS = 250;
export const ELITE_GUARDIAN_CAREER_KILL_BONUS = 25;

const KILL_TIER_THRESHOLDS: readonly number[] = [
  1_200,
  2_000,
  3_000,
  4_200,
  5_600,
  7_200,
  9_000,
  11_200,
  13_800,
  16_800,
  20_400,
  24_600,
  29_400,
  35_000,
  41_400,
  48_600,
  56_400,
  64_800,
  74_100,
  84_000,
  94_500,
  105_600,
  117_000,
  129_000,
  141_000,
  153_000,
  165_000,
  177_000,
  189_000,
  200_000,
];

const KILL_TIER_REWARDS: readonly number[] = [
  2_500, 3_000, 3_500, 4_200, 5_000,
  5_600, 6_400, 7_200, 8_200, 9_500,
  10_500, 11_800, 13_000, 14_500, 16_500,
  18_000, 20_000, 22_000, 24_500, 28_000,
  30_000, 32_500, 35_500, 39_000, 43_000,
  46_500, 50_500, 55_000, 62_000, 85_000,
];

const KILL_TIER_TITLES: readonly [string, string][] = [
  ['Éclaireur Géométrique', 'Geometric Scout'],
  ['Briseur de Cubes', 'Cube Breaker'],
  ['Arpenteur de Vecteurs', 'Vector Surveyor'],
  ['Sentinelle Facettée', 'Faceted Sentinel'],
  ['Chasseur de Sommets', 'Vertex Hunter'],
  ['Tacticien Polyédrique', 'Polyhedral Tactician'],
  ['Faucheur de Prisme', 'Prism Reaper'],
  ['Bastion d’Arête', 'Edge Bastion'],
  ['Vétéran des Arènes', 'Arena Veteran'],
  ['Maître des Facettes', 'Facet Master'],
  ['Commandant Isométrique', 'Isometric Commander'],
  ['Fléau des Tétraèdres', 'Tetrahedron Scourge'],
  ['Rempart Monolithique', 'Monolithic Bulwark'],
  ['Éclaireur Hyperplan', 'Hyperplane Striker'],
  ['Seigneur des Tores', 'Lord of Tori'],
  ['Architecte de Rupture', 'Fracture Architect'],
  ['Exécuteur Octaédrique', 'Octahedral Executor'],
  ['Gardien du Champ', 'Field Warden'],
  ['Catalyseur d’Élite', 'Elite Catalyst'],
  ['Souverain de l’Arsenal', 'Arsenal Sovereign'],
  ['Conquérant des Pylônes', 'Pylon Conqueror'],
  ['Briseur de Colosse', 'Colossus Breaker'],
  ['Forteresse 4D', '4D Fortress'],
  ['Vecteur Absolu', 'Absolute Vector'],
  ['Seigneur du Tesseract', 'Tesseract Overlord'],
  ['Cataclysme Géométrique', 'Geometric Cataclysm'],
  ['Légende Polyédrique', 'Polyhedral Legend'],
  ['Parangon Dimensionnel', 'Dimensional Paragon'],
  ['Émissaire de l’Infini', 'Infinity Emissary'],
  ['Souverain du Monolithe', 'Sovereign of the Monolith'],
];

export const KILL_PROGRESSION_TIERS: KillProgressionTierDef[] = KILL_TIER_THRESHOLDS.map(
  (requiredKills, idx) => {
    const tier = idx + 1;
    const polygonReward = KILL_TIER_REWARDS[idx];
    const [titleFr, titleEn] = KILL_TIER_TITLES[idx];
    if (tier === 30) {
      return {
        tier,
        requiredKills,
        polygonReward,
        titleFr,
        titleEn,
        bonusKind: 'apex',
        bonusValue: 0.1,
        bonusLabelFr: '+5% Dégâts, +10% ◆ & +2% Crit (Apex)',
        bonusLabelEn: '+5% Damage, +10% ◆ & +2% Crit (Apex)',
      };
    }
    const mod = (tier - 1) % 5;
    if (mod === 0) {
      return {
        tier,
        requiredKills,
        polygonReward,
        titleFr,
        titleEn,
        bonusKind: 'polygon',
        bonusValue: 0.05,
        bonusLabelFr: '+5% Polygones ◆ / partie',
        bonusLabelEn: '+5% Polygons ◆ / run',
      };
    }
    if (mod === 1) {
      return {
        tier,
        requiredKills,
        polygonReward,
        titleFr,
        titleEn,
        bonusKind: 'damage',
        bonusValue: 0.05,
        bonusLabelFr: '+5% Dégâts d’armes permanents',
        bonusLabelEn: '+5% Permanent weapon damage',
      };
    }
    if (mod === 2) {
      return {
        tier,
        requiredKills,
        polygonReward,
        titleFr,
        titleEn,
        bonusKind: 'max_hp',
        bonusValue: 0.05,
        bonusLabelFr: '+5% PV Max permanents',
        bonusLabelEn: '+5% Permanent Max HP',
      };
    }
    if (mod === 3) {
      return {
        tier,
        requiredKills,
        polygonReward,
        titleFr,
        titleEn,
        bonusKind: 'speed',
        bonusValue: 0.025,
        bonusLabelFr: '+2.5% Vitesse permanente',
        bonusLabelEn: '+2.5% Permanent move speed',
      };
    }
    return {
      tier,
      requiredKills,
      polygonReward,
      titleFr,
      titleEn,
      bonusKind: 'crit',
      bonusValue: 0.02,
      bonusLabelFr: '+2% Chance de Critique permanente',
      bonusLabelEn: '+2% Permanent Crit Chance',
    };
  },
);

export function getKillTierForTotalKills(totalKills: number): number {
  const safeKills = Math.max(0, Math.floor(totalKills));
  let tier = 0;
  for (const def of KILL_PROGRESSION_TIERS) {
    if (safeKills >= def.requiredKills) {
      tier = def.tier;
    } else {
      break;
    }
  }
  return tier;
}

export function getKillTierProgress(totalKills: number): {
  currentTier: number;
  nextTier: number | null;
  prevThreshold: number;
  nextThreshold: number;
  killsInSegment: number;
  killsNeededForSegment: number;
  pct: number;
  totalKills: number;
} {
  const safeKills = Math.max(0, Math.floor(totalKills));
  const currentTier = getKillTierForTotalKills(safeKills);
  if (currentTier >= MAX_KILL_TIER) {
    const cap = KILL_PROGRESSION_TIERS[KILL_PROGRESSION_TIERS.length - 1].requiredKills;
    return {
      currentTier: MAX_KILL_TIER,
      nextTier: null,
      prevThreshold: cap,
      nextThreshold: cap,
      killsInSegment: cap,
      killsNeededForSegment: cap,
      pct: 100,
      totalKills: safeKills,
    };
  }
  const prevThreshold = currentTier > 0 ? KILL_PROGRESSION_TIERS[currentTier - 1].requiredKills : 0;
  const nextDef = KILL_PROGRESSION_TIERS[currentTier];
  const nextThreshold = nextDef.requiredKills;
  const span = Math.max(1, nextThreshold - prevThreshold);
  const inSeg = Math.max(0, Math.min(span, safeKills - prevThreshold));
  return {
    currentTier,
    nextTier: nextDef.tier,
    prevThreshold,
    nextThreshold,
    killsInSegment: inSeg,
    killsNeededForSegment: span,
    pct: Math.min(100, Math.max(0, (inSeg / span) * 100)),
    totalKills: safeKills,
  };
}

export function computeKillTierBonuses(reachedTier: number): KillTierBonusSummary {
  const clamped = Math.max(0, Math.min(MAX_KILL_TIER, Math.floor(reachedTier)));
  const summary: KillTierBonusSummary = {
    damageMultBonus: 0,
    maxHpMultBonus: 0,
    polygonMultBonus: 0,
    speedMultBonus: 0,
    critChanceBonus: 0,
  };
  for (let i = 0; i < clamped; i++) {
    const def = KILL_PROGRESSION_TIERS[i];
    if (def.bonusKind === 'polygon') summary.polygonMultBonus += def.bonusValue;
    else if (def.bonusKind === 'damage') summary.damageMultBonus += def.bonusValue;
    else if (def.bonusKind === 'max_hp') summary.maxHpMultBonus += def.bonusValue;
    else if (def.bonusKind === 'speed') summary.speedMultBonus += def.bonusValue;
    else if (def.bonusKind === 'crit') summary.critChanceBonus += def.bonusValue;
    else if (def.bonusKind === 'apex') {
      summary.damageMultBonus += 0.05;
      summary.polygonMultBonus += 0.1;
      summary.critChanceBonus += 0.02;
    }
  }
  return summary;
}

export interface PlayerTitleDef {
  id: PlayerTitleId;
  labelFr: string;
  labelEn: string;
  unlockTier: number;
  isOgExclusive?: boolean;
}

export const PLAYER_TITLES: PlayerTitleDef[] = [
  { id: 'initiate', labelFr: 'Initié', labelEn: 'Initiate', unlockTier: 0 },
  { id: 'scout', labelFr: 'Éclaireur', labelEn: 'Scout', unlockTier: 2 },
  { id: 'strider', labelFr: 'Arpenteur', labelEn: 'Strider', unlockTier: 4 },
  { id: 'vanguard', labelFr: 'Avant-Garde', labelEn: 'Vanguard', unlockTier: 6 },
  { id: 'hunter', labelFr: 'Chasseur', labelEn: 'Hunter', unlockTier: 8 },
  { id: 'sentinel', labelFr: 'Sentinelle', labelEn: 'Sentinel', unlockTier: 10 },
  { id: 'architect', labelFr: 'Architecte', labelEn: 'Architect', unlockTier: 12 },
  { id: 'warden', labelFr: 'Gardien', labelEn: 'Warden', unlockTier: 15 },
  { id: 'vortex_born', labelFr: 'Singularité', labelEn: 'Singularity', unlockTier: 18 },
  { id: 'master_4d', labelFr: 'Maître 4D', labelEn: '4D Master', unlockTier: 20 },
  { id: 'luminary', labelFr: 'Luminaire', labelEn: 'Luminary', unlockTier: 23 },
  { id: 'apex', labelFr: 'Apex', labelEn: 'Apex', unlockTier: 26 },
  { id: 'grandmaster', labelFr: 'Grand Maître', labelEn: 'Grandmaster', unlockTier: 28 },
  { id: 'sovereign', labelFr: 'Souverain', labelEn: 'Sovereign', unlockTier: 30 },
  { id: 'og_glitch', labelFr: 'OG [GLITCH]', labelEn: 'OG [GLITCH]', unlockTier: 0, isOgExclusive: true },
];

export interface PlayerBannerColorDef {
  id: PlayerBannerColorId;
  nameFr: string;
  nameEn: string;
  bgCss: string;
  borderCss: string;
  textCss: string;
  unlockTier: number;
  isOgExclusive?: boolean;
}

export const PLAYER_BANNER_COLORS: PlayerBannerColorDef[] = [
  {
    id: 'obsidian',
    nameFr: 'Noir Brutal',
    nameEn: 'Brutal Black',
    bgCss: '#0E0E10',
    borderCss: '#0E0E10',
    textCss: '#FFFFFF',
    unlockTier: 0,
  },
  {
    id: 'chalk',
    nameFr: 'Craie',
    nameEn: 'Chalk',
    bgCss: '#F4F4F5',
    borderCss: '#0E0E10',
    textCss: '#0E0E10',
    unlockTier: 0,
  },
  {
    id: 'brass',
    nameFr: 'Or Laiton',
    nameEn: 'Brass Gold',
    bgCss: '#FEF3C7',
    borderCss: '#B45309',
    textCss: '#78350F',
    unlockTier: 0,
  },
  {
    id: 'cyan',
    nameFr: 'Cyan Prisme',
    nameEn: 'Prism Cyan',
    bgCss: '#E0F2FE',
    borderCss: '#0284C7',
    textCss: '#0C4A6E',
    unlockTier: 2,
  },
  {
    id: 'amber',
    nameFr: 'Ambre Solaire',
    nameEn: 'Solar Amber',
    bgCss: '#FFEDD5',
    borderCss: '#EA580C',
    textCss: '#7C2D12',
    unlockTier: 4,
  },
  {
    id: 'vermilion',
    nameFr: 'Vermillon',
    nameEn: 'Vermilion',
    bgCss: '#FEE2E2',
    borderCss: '#DC2626',
    textCss: '#7F1D1D',
    unlockTier: 6,
  },
  {
    id: 'cobalt',
    nameFr: 'Cobalt',
    nameEn: 'Cobalt',
    bgCss: '#DBEAFE',
    borderCss: '#1D4ED8',
    textCss: '#1E3A8A',
    unlockTier: 8,
  },
  {
    id: 'indigo',
    nameFr: 'Indigo Void',
    nameEn: 'Void Indigo',
    bgCss: '#E0E7FF',
    borderCss: '#4338CA',
    textCss: '#1E1B4B',
    unlockTier: 10,
  },
  {
    id: 'rose',
    nameFr: 'Quartz Rose',
    nameEn: 'Rose Quartz',
    bgCss: '#FFE4E6',
    borderCss: '#E11D48',
    textCss: '#881337',
    unlockTier: 12,
  },
  {
    id: 'emerald',
    nameFr: 'Émeraude',
    nameEn: 'Emerald',
    bgCss: '#ECFDF5',
    borderCss: '#059669',
    textCss: '#064E3B',
    unlockTier: 15,
  },
  {
    id: 'amethyst',
    nameFr: 'Améthyste',
    nameEn: 'Amethyst',
    bgCss: 'linear-gradient(135deg, #3B0764 0%, #6B21A8 100%)',
    borderCss: '#C084FC',
    textCss: '#FAF5FF',
    unlockTier: 18,
  },
  {
    id: 'eclipse',
    nameFr: 'Éclipse',
    nameEn: 'Eclipse',
    bgCss: 'linear-gradient(135deg, #09090B 0%, #312E81 100%)',
    borderCss: '#818CF8',
    textCss: '#E0E7FF',
    unlockTier: 22,
  },
  {
    id: 'solar_gold',
    nameFr: 'Or Absolu',
    nameEn: 'Absolute Gold',
    bgCss: 'linear-gradient(135deg, #78350F 0%, #D97706 55%, #FACC15 100%)',
    borderCss: '#FEF08A',
    textCss: '#0E0E10',
    unlockTier: 30,
  },
  {
    id: 'og_matrix',
    nameFr: 'Matrice OG',
    nameEn: 'OG Matrix',
    bgCss: 'linear-gradient(135deg, #020805 0%, #052E16 65%, #064E3B 100%)',
    borderCss: '#00FF66',
    textCss: '#00FF66',
    unlockTier: 0,
    isOgExclusive: true,
  },
];

export function isTitleUnlocked(
  def: PlayerTitleDef,
  completedTier: number,
  purchasedCosmetics?: string[]
): boolean {
  if (def.isOgExclusive) return Boolean(purchasedCosmetics?.includes(`title:${def.id}`));
  return completedTier >= def.unlockTier;
}

export function isBannerUnlocked(
  def: PlayerBannerColorDef,
  completedTier: number,
  purchasedCosmetics?: string[]
): boolean {
  if (def.isOgExclusive) return Boolean(purchasedCosmetics?.includes(`banner:${def.id}`));
  return completedTier >= def.unlockTier;
}

export function getPlayerTitleDef(id?: PlayerTitleId): PlayerTitleDef {
  return PLAYER_TITLES.find((t) => t.id === id) ?? PLAYER_TITLES[0];
}

export function getPlayerBannerColorDef(id?: PlayerBannerColorId): PlayerBannerColorDef {
  return PLAYER_BANNER_COLORS.find((b) => b.id === id) ?? PLAYER_BANNER_COLORS[0];
}



