import type { MapStyleId } from './types';

export type MapStyleDecorKind =
  | 'none'
  | 'christmas'
  | 'sakura'
  | 'aurora'
  | 'ember'
  | 'synthwave'
  | 'gilded'
  | 'toxic'
  | 'blueprint'
  | 'matrix';

export interface MapStyleDef {
  id: MapStyleId;
  nameFr: string;
  nameEn: string;
  descFr: string;
  descEn: string;
  decorLabelFr: string;
  decorLabelEn: string;
  unlockLevel: number;
  cost: number;
  isGiftable?: boolean;
  isOgExclusive?: boolean;
  previewGradient: string;
  swatches: [string, string, string, string];
  // Sky, fog & depth
  bgHex: number;
  fogHex: number;
  fogNear: number;
  fogFar: number;
  fogDensity: number;
  fogOverlayHex: number;
  fogOverlayMinAlpha: number;
  fogOverlayMaxAlpha: number;
  // Lighting
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  keyColorHex: number;
  keyIntensity: number;
  // World architecture & ground tint
  floorTintHex: number;
  pillarHex: number;
  spireHex: number;
  tallColHex: number;
  anchorHex: number;
  trailSlabHex: number;
  // Enemy palette tinting
  enemyPrimaryHex: number;
  enemySecondaryHex: number;
  enemyEliteHex: number;
  enemyTintStrength: number;
  // Custom 3D decorations
  decorKind: MapStyleDecorKind;
  decorPalette: number[];
  ambientParticleHex: number;
}

export const MAP_STYLE_COST = 15_000;

export const MAP_STYLES: MapStyleDef[] = [
  {
    id: 'default',
    nameFr: 'Arène d’origine',
    nameEn: 'Original Arena',
    descFr: 'Restaure la palette, l’éclairage et le brouillard natifs de chaque arène.',
    descEn: 'Restores the native palette, lighting, and fog of each arena.',
    decorLabelFr: 'Aucun décor ajouté',
    decorLabelEn: 'No extra decor',
    unlockLevel: 1,
    cost: 0,
    previewGradient: 'linear-gradient(135deg, #DED9CF 0%, #B8B5AC 52%, #2A2C34 100%)',
    swatches: ['#DED9CF', '#9CA0AA', '#4B4E57', '#0E0E10'],
    bgHex: 0xded9cf,
    fogHex: 0xded9cf,
    fogNear: 78,
    fogFar: 172,
    fogDensity: 0.08,
    fogOverlayHex: 0xded9cf,
    fogOverlayMinAlpha: 0.0,
    fogOverlayMaxAlpha: 0.54,
    hemiSkyHex: 0xffffff,
    hemiGroundHex: 0x5c5e66,
    hemiIntensity: 0.86,
    keyColorHex: 0xffffff,
    keyIntensity: 1.56,
    floorTintHex: 0xffffff,
    pillarHex: 0x888b94,
    spireHex: 0x4b4e57,
    tallColHex: 0x9ca0aa,
    anchorHex: 0x22d3ee,
    trailSlabHex: 0x23262e,
    enemyPrimaryHex: 0xffffff,
    enemySecondaryHex: 0xffffff,
    enemyEliteHex: 0xffffff,
    enemyTintStrength: 0,
    decorKind: 'none',
    decorPalette: [],
    ambientParticleHex: 0xffffff,
  },
  {
    id: 'christmas',
    nameFr: 'Solstice de Noël',
    nameEn: 'Christmas Solstice',
    descFr: 'Dalles enneigées aux joints givrés, sapins étoilés, cadeaux isolés et bonhommes de neige.',
    descEn: 'Frosted snow flagstones with icy seams, starry pines, standalone gift clusters, and snowmen.',
    decorLabelFr: 'Sol givré · Sapins & cadeaux',
    decorLabelEn: 'Frosted floor · Pines & gifts',
    unlockLevel: 1,
    cost: MAP_STYLE_COST,
    isGiftable: true,
    previewGradient: 'linear-gradient(135deg, #DCE9F7 0%, #15803D 48%, #DC2626 78%, #FACC15 100%)',
    swatches: ['#DCE9F7', '#15803D', '#DC2626', '#FACC15'],
    bgHex: 0xd2e3f5,
    fogHex: 0xdce9f7,
    fogNear: 58,
    fogFar: 152,
    fogDensity: 0.22,
    fogOverlayHex: 0xedf4fc,
    fogOverlayMinAlpha: 0.06,
    fogOverlayMaxAlpha: 0.62,
    hemiSkyHex: 0xe8f3ff,
    hemiGroundHex: 0x8fa8c2,
    hemiIntensity: 1.02,
    keyColorHex: 0xfff5e6,
    keyIntensity: 1.62,
    floorTintHex: 0xeef5ff,
    pillarHex: 0x166534,
    spireHex: 0xb91c1c,
    tallColHex: 0xdce6f2,
    anchorHex: 0xfacc15,
    trailSlabHex: 0x991b1b,
    enemyPrimaryHex: 0xb91c1c,
    enemySecondaryHex: 0x15803d,
    enemyEliteHex: 0xf59e0b,
    enemyTintStrength: 0.62,
    decorKind: 'christmas',
    decorPalette: [0xdc2626, 0x15803d, 0xfacc15, 0xf8fafc, 0x1d4ed8],
    ambientParticleHex: 0xffffff,
  },
  {
    id: 'sakura_dusk',
    nameFr: 'Crépuscule Sakura',
    nameEn: 'Sakura Dusk',
    descFr: 'Parvis de temple rose-ivoire parsemé de pétales, cerisiers en fleurs, portails torii et lanternes tōrō.',
    descEn: 'Rose-ivory temple courtyard stone strewn with petals, cherry trees, vermilion torii gates, and tōrō lanterns.',
    decorLabelFr: 'Sol zen · Torii & cerisiers',
    decorLabelEn: 'Zen floor · Torii & sakura',
    unlockLevel: 5,
    cost: MAP_STYLE_COST,
    previewGradient: 'linear-gradient(135deg, #FBD5E5 0%, #EC4899 52%, #4C1D45 100%)',
    swatches: ['#FBD5E5', '#EC4899', '#BE123C', '#FDE68A'],
    bgHex: 0xf4cfe0,
    fogHex: 0xf7d8e6,
    fogNear: 54,
    fogFar: 146,
    fogDensity: 0.26,
    fogOverlayHex: 0xfce7f3,
    fogOverlayMinAlpha: 0.07,
    fogOverlayMaxAlpha: 0.62,
    hemiSkyHex: 0xffd6e8,
    hemiGroundHex: 0x834461,
    hemiIntensity: 0.96,
    keyColorHex: 0xffead6,
    keyIntensity: 1.54,
    floorTintHex: 0xfdf0f5,
    pillarHex: 0x9d174d,
    spireHex: 0x4c1d45,
    tallColHex: 0xe6b8cc,
    anchorHex: 0xfbbf24,
    trailSlabHex: 0x831843,
    enemyPrimaryHex: 0xdb2777,
    enemySecondaryHex: 0x7e22ce,
    enemyEliteHex: 0xf59e0b,
    enemyTintStrength: 0.54,
    decorKind: 'sakura',
    decorPalette: [0xf472b6, 0xfbcfe8, 0xbe123c, 0xfde68a],
    ambientParticleHex: 0xf9a8d4,
  },
  {
    id: 'aurora_arctic',
    nameFr: 'Aurore Boréale',
    nameEn: 'Boreal Aurora',
    descFr: 'Dalles de banquise aux reflets turquoise, grappes de cristaux polaires et rideaux d’aurores boréales.',
    descEn: 'Glacial slate-blue ice flagstones with aurora seams, crystal spires, and polar aurora curtains.',
    decorLabelFr: 'Banquise · Cristaux & aurores',
    decorLabelEn: 'Glacier · Crystals & aurora',
    unlockLevel: 10,
    cost: MAP_STYLE_COST,
    previewGradient: 'linear-gradient(135deg, #0D2235 0%, #0EA5E9 52%, #34D399 100%)',
    swatches: ['#0D2235', '#0EA5E9', '#34D399', '#E0F2FE'],
    bgHex: 0x0d2238,
    fogHex: 0x13344c,
    fogNear: 50,
    fogFar: 138,
    fogDensity: 0.34,
    fogOverlayHex: 0x164a63,
    fogOverlayMinAlpha: 0.06,
    fogOverlayMaxAlpha: 0.62,
    hemiSkyHex: 0x67e8f9,
    hemiGroundHex: 0x0c1f30,
    hemiIntensity: 0.94,
    keyColorHex: 0xcffafe,
    keyIntensity: 1.5,
    floorTintHex: 0x82b8d0,
    pillarHex: 0x0c4a6e,
    spireHex: 0x047857,
    tallColHex: 0x38bdf8,
    anchorHex: 0x34d399,
    trailSlabHex: 0x0f766e,
    enemyPrimaryHex: 0x06b6d4,
    enemySecondaryHex: 0x10b981,
    enemyEliteHex: 0x7dd3fc,
    enemyTintStrength: 0.56,
    decorKind: 'aurora',
    decorPalette: [0x2dd4bf, 0x38bdf8, 0x6ee7b7, 0xe0f2fe],
    ambientParticleHex: 0x67e8f9,
  },
  {
    id: 'obsidian_ember',
    nameFr: 'Obsidienne & Braises',
    nameEn: 'Obsidian Ember',
    descFr: 'Dalles de basalte aux joints de braise, orgues volcaniques, cratères en fusion et étincelles.',
    descEn: 'Volcanic basalt ashlar slabs with glowing ember seams, pillar clusters, craters, and rising sparks.',
    decorLabelFr: 'Basalte & lave · Cratères',
    decorLabelEn: 'Magma basalt · Craters',
    unlockLevel: 15,
    cost: MAP_STYLE_COST,
    previewGradient: 'linear-gradient(135deg, #181214 0%, #7C2D12 50%, #F97316 84%, #FDE047 100%)',
    swatches: ['#1F1514', '#7C2D12', '#F97316', '#FDE047'],
    bgHex: 0x221311,
    fogHex: 0x381c15,
    fogNear: 48,
    fogFar: 132,
    fogDensity: 0.36,
    fogOverlayHex: 0x5c2614,
    fogOverlayMinAlpha: 0.08,
    fogOverlayMaxAlpha: 0.68,
    hemiSkyHex: 0xfdba74,
    hemiGroundHex: 0x1a0e0a,
    hemiIntensity: 0.88,
    keyColorHex: 0xffedd5,
    keyIntensity: 1.56,
    floorTintHex: 0x8a7068,
    pillarHex: 0x261e1d,
    spireHex: 0x9a3412,
    tallColHex: 0x452f29,
    anchorHex: 0xf97316,
    trailSlabHex: 0x7c2d12,
    enemyPrimaryHex: 0xea580c,
    enemySecondaryHex: 0xdc2626,
    enemyEliteHex: 0xfacc15,
    enemyTintStrength: 0.58,
    decorKind: 'ember',
    decorPalette: [0xf97316, 0xef4444, 0xfacc15, 0x292524],
    ambientParticleHex: 0xfb923c,
  },
  {
    id: 'cyber_synthwave',
    nameFr: 'Néon Rétrowave',
    nameEn: 'Synthwave Neon',
    descFr: 'Grille laser cyan & magenta sur sol nocturne, portails d’anneaux néon, pylônes cyber et pyramides outrun.',
    descEn: 'Glowing cyan & magenta laser grid floor, neon ring portals, cyber pylons, and outrun pyramids.',
    decorLabelFr: 'Grille néon · Portails cyber',
    decorLabelEn: 'Neon grid · Cyber portals',
    unlockLevel: 20,
    cost: MAP_STYLE_COST,
    previewGradient: 'linear-gradient(135deg, #1E113A 0%, #9333EA 46%, #EC4899 76%, #22D3EE 100%)',
    swatches: ['#1E113A', '#9333EA', '#EC4899', '#22D3EE'],
    bgHex: 0x1a0f36,
    fogHex: 0x2c1450,
    fogNear: 52,
    fogFar: 140,
    fogDensity: 0.3,
    fogOverlayHex: 0x4c1d95,
    fogOverlayMinAlpha: 0.06,
    fogOverlayMaxAlpha: 0.62,
    hemiSkyHex: 0xf0abfc,
    hemiGroundHex: 0x111827,
    hemiIntensity: 0.94,
    keyColorHex: 0x67e8f9,
    keyIntensity: 1.54,
    floorTintHex: 0x756da4,
    pillarHex: 0x312e81,
    spireHex: 0xdb2777,
    tallColHex: 0x581c87,
    anchorHex: 0x22d3ee,
    trailSlabHex: 0x9d174d,
    enemyPrimaryHex: 0xec4899,
    enemySecondaryHex: 0x06b6d4,
    enemyEliteHex: 0xa855f7,
    enemyTintStrength: 0.6,
    decorKind: 'synthwave',
    decorPalette: [0x22d3ee, 0xec4899, 0xa855f7, 0xfde047],
    ambientParticleHex: 0x22d3ee,
  },
  {
    id: 'gilded_marble',
    nameFr: 'Marbre & Or Royal',
    nameEn: 'Gilded Marble',
    descFr: 'Dalles de marbre de Carrare veiné aux filets d’or, arches de temple, obélisques et astrolabes.',
    descEn: 'Veined Carrara marble flagstones with antique gold seams, temple arches, obelisks, and astrolabes.',
    decorLabelFr: 'Marbre doré · Temples royaux',
    decorLabelEn: 'Gold marble · Royal temples',
    unlockLevel: 25,
    cost: MAP_STYLE_COST,
    previewGradient: 'linear-gradient(135deg, #FAF6EE 0%, #E7D8B9 48%, #B45309 86%, #FACC15 100%)',
    swatches: ['#FAF6EE', '#E7D8B9', '#B45309', '#FACC15'],
    bgHex: 0xefe6d5,
    fogHex: 0xf5ecd9,
    fogNear: 72,
    fogFar: 170,
    fogDensity: 0.14,
    fogOverlayHex: 0xfbf6ea,
    fogOverlayMinAlpha: 0.02,
    fogOverlayMaxAlpha: 0.48,
    hemiSkyHex: 0xfffbeb,
    hemiGroundHex: 0x8b7355,
    hemiIntensity: 1.0,
    keyColorHex: 0xfff3c4,
    keyIntensity: 1.66,
    floorTintHex: 0xfffaf0,
    pillarHex: 0xd6c7ab,
    spireHex: 0xb45309,
    tallColHex: 0xebe2d0,
    anchorHex: 0xf59e0b,
    trailSlabHex: 0x92400e,
    enemyPrimaryHex: 0xd97706,
    enemySecondaryHex: 0x78350f,
    enemyEliteHex: 0xfacc15,
    enemyTintStrength: 0.52,
    decorKind: 'gilded',
    decorPalette: [0xf59e0b, 0xfde047, 0xd6c7ab, 0x92400e],
    ambientParticleHex: 0xfde047,
  },
  {
    id: 'toxic_bunker',
    nameFr: 'Bio-Nébuleuse',
    nameEn: 'Bio Nebula',
    descFr: 'Plaques de bunker rivetées aux joints bio-luminescents, champignons mutagènes et cuves scellées.',
    descEn: 'Riveted bunker steel plates with subtle bio-lime seams, mutagen mushrooms, and sealed vats.',
    decorLabelFr: 'Bunker riveté · Cuves bio',
    decorLabelEn: 'Riveted steel · Bio-vats',
    unlockLevel: 30,
    cost: MAP_STYLE_COST,
    previewGradient: 'linear-gradient(135deg, #18211C 0%, #3F6212 50%, #A3E635 100%)',
    swatches: ['#18211C', '#3F6212', '#84CC16', '#D9F99D'],
    bgHex: 0x19231b,
    fogHex: 0x233323,
    fogNear: 48,
    fogFar: 132,
    fogDensity: 0.38,
    fogOverlayHex: 0x365314,
    fogOverlayMinAlpha: 0.08,
    fogOverlayMaxAlpha: 0.66,
    hemiSkyHex: 0xd9f99d,
    hemiGroundHex: 0x121b12,
    hemiIntensity: 0.88,
    keyColorHex: 0xecfccb,
    keyIntensity: 1.48,
    floorTintHex: 0x869c7e,
    pillarHex: 0x273324,
    spireHex: 0x4d7c0f,
    tallColHex: 0x3f4f38,
    anchorHex: 0xa3e635,
    trailSlabHex: 0x3f6212,
    enemyPrimaryHex: 0xfacc15,
    enemySecondaryHex: 0xf97316,
    enemyEliteHex: 0xf43f5e,
    enemyTintStrength: 0.52,
    decorKind: 'toxic',
    decorPalette: [0xa3e635, 0x4ade80, 0x1f2937, 0xfef08a],
    ambientParticleHex: 0xbef264,
  },
  {
    id: 'astral_blueprint',
    nameFr: 'Blueprint Astral',
    nameEn: 'Astral Blueprint',
    descFr: 'Plan cyanotype épuré aux repères blancs, gyroscopes armillaires, blocs CAO et balises.',
    descEn: 'Clean white-on-blue cyanotype architectural grid with registration ticks, armillary gyroscopes, and CAD blocks.',
    decorLabelFr: 'Papier cyanotype · Gyroscopes',
    decorLabelEn: 'Cyanotype grid · Gyroscopes',
    unlockLevel: 35,
    cost: MAP_STYLE_COST,
    previewGradient: 'linear-gradient(135deg, #0F2D6B 0%, #1D4ED8 52%, #93C5FD 84%, #FFFFFF 100%)',
    swatches: ['#0F2D6B', '#1D4ED8', '#93C5FD', '#FFFFFF'],
    bgHex: 0x0f2f70,
    fogHex: 0x17408c,
    fogNear: 64,
    fogFar: 158,
    fogDensity: 0.2,
    fogOverlayHex: 0x2563eb,
    fogOverlayMinAlpha: 0.04,
    fogOverlayMaxAlpha: 0.5,
    hemiSkyHex: 0xdbeafe,
    hemiGroundHex: 0x172554,
    hemiIntensity: 1.0,
    keyColorHex: 0xffffff,
    keyIntensity: 1.62,
    floorTintHex: 0x7eaef5,
    pillarHex: 0x1e40af,
    spireHex: 0x60a5fa,
    tallColHex: 0x2563eb,
    anchorHex: 0xffffff,
    trailSlabHex: 0x1e3a8a,
    enemyPrimaryHex: 0xe0f2fe,
    enemySecondaryHex: 0x60a5fa,
    enemyEliteHex: 0xfde047,
    enemyTintStrength: 0.54,
    decorKind: 'blueprint',
    decorPalette: [0xffffff, 0x93c5fd, 0x3b82f6, 0x38bdf8],
    ambientParticleHex: 0xdbeafe,
  },
  {
    id: 'og_glitch_matrix',
    nameFr: 'Matrice OG [GLITCH]',
    nameEn: 'OG Matrix [GLITCH]',
    descFr: 'Exclusivité Vétérans : grille phosphore émeraude, piliers de données glitchés et pluie numérique verte.',
    descEn: 'Veteran Exclusive: emerald phosphor grid, glitched data monoliths, and falling green digital rain.',
    decorLabelFr: 'Pluie Matrix · Piliers Glitch OG',
    decorLabelEn: 'Matrix rain · OG Glitch pillars',
    unlockLevel: 1,
    cost: 0,
    isGiftable: true,
    isOgExclusive: true,
    previewGradient: 'linear-gradient(135deg, #020805 0%, #052E16 42%, #00FF66 84%, #DCFCE7 100%)',
    swatches: ['#020805', '#065F46', '#00FF66', '#DCFCE7'],
    bgHex: 0x020704,
    fogHex: 0x031109,
    fogNear: 56,
    fogFar: 148,
    fogDensity: 0.24,
    fogOverlayHex: 0x041a0d,
    fogOverlayMinAlpha: 0.05,
    fogOverlayMaxAlpha: 0.56,
    hemiSkyHex: 0x4ade80,
    hemiGroundHex: 0x020804,
    hemiIntensity: 0.72,
    keyColorHex: 0xdcfce7,
    keyIntensity: 1.55,
    floorTintHex: 0x86efac,
    pillarHex: 0x064e3b,
    spireHex: 0x00ff66,
    tallColHex: 0x052e16,
    anchorHex: 0x4ade80,
    trailSlabHex: 0x022c22,
    enemyPrimaryHex: 0x86efac,
    enemySecondaryHex: 0x10b981,
    enemyEliteHex: 0x00ff66,
    enemyTintStrength: 0.42,
    decorKind: 'matrix',
    decorPalette: [0x00ff66, 0x22c55e, 0x064e3b, 0xdcfce7],
    ambientParticleHex: 0x00ff66,
  },
];

export const CUSTOM_MAP_STYLES: MapStyleDef[] = MAP_STYLES.filter((s) => s.id !== 'default');

export const MAP_STYLE_IDS: MapStyleId[] = MAP_STYLES.map((s) => s.id);

export function getMapStyleDef(id: MapStyleId | string | undefined): MapStyleDef {
  return MAP_STYLES.find((s) => s.id === id) ?? MAP_STYLES[0];
}

export function getMapStyleCost(id: string): number {
  return MAP_STYLES.find((s) => s.id === id)?.cost ?? MAP_STYLE_COST;
}

export function getMapStyleUnlockLevel(id: string): number {
  return MAP_STYLES.find((s) => s.id === id)?.unlockLevel ?? 1;
}

export function getMapStylesTotalPolygonCost(): number {
  return CUSTOM_MAP_STYLES.reduce((sum, s) => sum + s.cost, 0);
}
