import { focusCount, focusCooldown } from './focus';
import { getEnchantmentColorDef, getEnergyColorDef } from './progression';
import type {
  AbilityId,
  ArenaModifier,
  BossKind,
  ClayBiome,
  DimensionFloorStyle,
  DimensionProfile,
  DimensionPropStyle,
  DimensionRegime,
  EnchantmentColorId,
  EnemyKind,
  EnemyModifierId,
  EnergyColorId,
  PassiveDefinition,
  PassiveId,
  PlayerFormTier,
  RelicBonusType,
  RunConfig,
  SpawnArenaId,
  SynergyInfo,
  TesseractColorId,
  TesseractMaterialId,
  UltimateVariantDef,
  UltimateVariantId,
  WeaponDefinition,
  WeaponId,
  WeaponVariantDef,
  WeaponVariantId,
} from './types';

export const STARTER_WEAPONS: WeaponId[] = [
  'lance',
  'cube_volley',
  'laser',
  'orbit',
  'familiar',
  'disc',
];

export const WEAPON_ORDER: WeaponId[] = [
  'lance',
  'cube_volley',
  'laser',
  'orbit',
  'familiar',
  'disc',
  'arc',
  'quake',
  'mortar',
  'pylon',
  'scythe',
  'vortex',
  'whip',
  'trail',
  'star_boomerang',
  'tesseract_mines',
  'pendulum',
  'diapason',
  'guillotine',
  'minkowski',
  'prism_array',
  'hyperfold',
  'solar_beam',
  'kaleideod',
  'barrier_3d',
];

export const PASSIVE_ORDER: PassiveId[] = [
  'passive_damage',
  'passive_reload',
  'passive_area',
  'passive_hull',
  'passive_crit',
  'passive_vampirism',
  'passive_echo',
  'passive_thorns',
  'passive_reactive_armor',
  'passive_extension',
  'passive_spectral_void',
  'passive_renaissance',
  'passive_dimensional_dodge',
  'passive_warp_acceleration',
  'passive_gravitational_anchor',
];

export interface WeaponPowerRating {
  score: number; // Invisible 1-100 power rating for weapon balance and scaling
  damageScale: number; // Damage tuning scalar (compensates for AOE vs single-target)
  cooldownScale: number; // Attack pacing scalar
  ratingTitle: string; // Internal archetype label
}

export const WEAPON_POWER_RATINGS: Record<WeaponId, WeaponPowerRating> = {
  // Common (Accessible, direct, high single-target / focused DPS)
  lance: { score: 48, damageScale: 1.38, cooldownScale: 1.0, ratingTitle: 'Core Projectile' },
  cube_volley: { score: 54, damageScale: 1.22, cooldownScale: 1.0, ratingTitle: 'Multi-Spread' },
  disc: { score: 58, damageScale: 1.32, cooldownScale: 1.0, ratingTitle: 'Kinetic Ricochet' },
  trail: { score: 52, damageScale: 0.78, cooldownScale: 1.0, ratingTitle: 'Ground Vector' },
  whip: { score: 55, damageScale: 1.12, cooldownScale: 1.0, ratingTitle: 'Directional Cleave' },

  // Rare (Tactical, sustained, multi-angle coverage)
  laser: { score: 65, damageScale: 0.66, cooldownScale: 1.0, ratingTitle: 'Continuous Beam' },
  orbit: { score: 68, damageScale: 1.85, cooldownScale: 1.0, ratingTitle: 'Orbital Ward' },
  familiar: { score: 66, damageScale: 0.84, cooldownScale: 1.0, ratingTitle: 'Autonomous Drone' },
  star_boomerang: { score: 67, damageScale: 1.52, cooldownScale: 1.0, ratingTitle: 'Recurve Projectile' },
  tesseract_mines: { score: 70, damageScale: 1.14, cooldownScale: 1.05, ratingTitle: 'Spatial Traps' },
  arc: { score: 72, damageScale: 0.92, cooldownScale: 1.05, ratingTitle: 'Chain Conduction' },

  // Epic (Devastating area control, heavy crowd management, fortified)
  quake: { score: 82, damageScale: 0.96, cooldownScale: 1.25, ratingTitle: 'Seismic Shockwave' },
  mortar: { score: 80, damageScale: 1.32, cooldownScale: 1.15, ratingTitle: 'Vertical Bombardment' },
  pylon: { score: 84, damageScale: 1.42, cooldownScale: 0.98, ratingTitle: 'Tesla Node Grid' },
  pendulum: { score: 83, damageScale: 1.14, cooldownScale: 0.98, ratingTitle: 'Kinetic Resonator' },
  diapason: { score: 85, damageScale: 0.28, cooldownScale: 1.18, ratingTitle: 'Harmonic Pulse' },
  guillotine: { score: 86, damageScale: 1.40, cooldownScale: 1.20, ratingTitle: 'Orthogonal Execution' },
  barrier_3d: { score: 87, damageScale: 1.14, cooldownScale: 1.15, ratingTitle: 'Geometric Fortification' },

  // Mythic (Reality-bending anomalies, spacetime manipulation, apex survival)
  scythe: { score: 94, damageScale: 1.24, cooldownScale: 1.10, ratingTitle: 'Reactive Aegis' },
  vortex: { score: 95, damageScale: 0.98, cooldownScale: 1.20, ratingTitle: 'Gravitational Singularity' },
  prism_array: { score: 93, damageScale: 1.75, cooldownScale: 0.95, ratingTitle: 'Bifrost Refractor' },
  minkowski: { score: 96, damageScale: 1.25, cooldownScale: 1.02, ratingTitle: 'Spacetime Mirror' },
  hyperfold: { score: 98, damageScale: 0.94, cooldownScale: 1.15, ratingTitle: '4D Spatial Fold' },
  solar_beam: { score: 97, damageScale: 0.98, cooldownScale: 1.20, ratingTitle: 'Celestial Ray' },
  kaleideod: { score: 99, damageScale: 0.92, cooldownScale: 1.15, ratingTitle: 'Hyperdimensional Matrix' },
};

export function getWeaponPowerRating(id: WeaponId): WeaponPowerRating {
  return WEAPON_POWER_RATINGS[id] ?? { score: 50, damageScale: 1.0, cooldownScale: 1.0, ratingTitle: 'Standard' };
}

export const WEAPON_DEFS: Record<WeaponId, WeaponDefinition> = {
  lance: {
    id: 'lance',
    category: 'weapon',
    rarity: 'common',
    shortName: 'Lance',
    title: 'Aiguille perforante',
    description: 'Tire des aiguilles droites qui percent plusieurs ennemis en ligne.',
    awakenedDescription: 'Variante Niv. 4 · Ultime Niv. 6.',
    maxRank: 6,
    variantRank: 4,
    variants: [
      {
        id: 'lance_var_velocity',
        weaponId: 'lance',
        name: 'Vecteur Rapide',
        tagline: '+28% vitesse · +2 perforations',
        description: 'Accélère la trajectoire et traverse plus profondément les lignes ennemies.',
        tags: ['+28% vitesse', '+2 perce', 'Ligne droite'],
        ultimateIds: ['lance_hypersonic', 'lance_detonate'],
      },
      {
        id: 'lance_var_volley',
        weaponId: 'lance',
        name: 'Prisme en Éventail',
        tagline: '+1 aiguille · +18% cadence',
        description: 'Élargit votre salve en éventail angulaire pour couvrir les flancs.',
        tags: ['+1 aiguille', '+18% cadence', 'Éventail'],
        ultimateIds: ['lance_fan', 'lance_detonate'],
      },
    ],
    ultimates: [
      {
        id: 'lance_hypersonic',
        weaponId: 'lance',
        name: 'Lance Hypersonique',
        tagline: 'Perforation infinie · Onde de choc au kill',
        description: 'Traverse toute la horde d’un trait et libère une onde à chaque élimination.',
        tags: ['Perce infini', '+60% vitesse', 'Onde au kill'],
      },
      {
        id: 'lance_fan',
        weaponId: 'lance',
        name: 'Harpon Ricochet',
        tagline: 'Salve de 5 lances · 2 ricochets guidés',
        description: 'Tire 5 lances qui rebondissent d’une cible géométrique à l’autre.',
        tags: ['5 lances', '2 ricochets', 'Rebond guidé'],
      },
      {
        id: 'lance_detonate',
        weaponId: 'lance',
        name: 'Lance Implosion',
        tagline: 'Explosion prismatique à chaque impact',
        description: 'Chaque impact déclenche une petite onde explosive sur le groupe touché.',
        tags: ['Onde d’impact', '+30% dégâts', 'Croisement'],
      },
    ],
  },
  laser: {
    id: 'laser',
    category: 'weapon',
    rarity: 'rare',
    shortName: 'Laser',
    title: 'Rayon instantané',
    description: 'Projette un rayon net qui traverse instantanément toute une file ennemie.',
    awakenedDescription: 'Variante Niv. 4 · Ultime Niv. 6.',
    maxRank: 6,
    variantRank: 4,
    variants: [
      {
        id: 'laser_var_sweep',
        weaponId: 'laser',
        name: 'Diffraction Sweep',
        tagline: '+1 extra beam · +15% firing cadence',
        description: 'Splits the optical array wider for rapid crowd-clearing beam coverage.',
        tags: ['+1 beam', '+15% cadence', 'Wide sweep'],
        ultimateIds: ['laser_sweep', 'laser_mirror'],
      },
      {
        id: 'laser_var_focus',
        weaponId: 'laser',
        name: 'High-Energy Focus',
        tagline: '×1.4 beam width · +22% beam damage',
        description: 'Compresses optical flux into heavier, high-penetration prismatic rays.',
        tags: ['+22% damage', '×1.4 width', 'Heavy pierce'],
        ultimateIds: ['laser_focus', 'laser_mirror'],
      },
    ],
    ultimates: [
      {
        id: 'laser_sweep',
        weaponId: 'laser',
        name: 'Rotating Solar Cross',
        tagline: '4–5 blazing helical rays sweeping 360°',
        description: 'Collimated solar beams sweep continuously around the tesseract at high cadence.',
        tags: ['360° rotation', 'Continuous sweep', 'High cadence'],
      },
      {
        id: 'laser_mirror',
        weaponId: 'laser',
        name: 'Mirror Lattice',
        tagline: '×2 refraction on every enemy hit',
        description: 'Each target pierced by the primary beam refracts 2 thinner beams onto nearby foes.',
        tags: ['Split per target', '½-width rays', 'Cross-branch'],
      },
      {
        id: 'laser_focus',
        weaponId: 'laser',
        name: 'Focal Convergence',
        tagline: 'Twin anti-colossus mega-beams + impact rings',
        description: 'Concentrates full output into 2 massive beams that detonate prismatic shock rings along every pierced target.',
        tags: ['Damage ×3.2', 'Impact rings', 'Elite priority'],
      },
    ],
  },
  orbit: {
    id: 'orbit',
    category: 'weapon',
    rarity: 'rare',
    shortName: 'Orbites',
    title: 'Lames rotatives',
    description: 'Des cristaux tournent autour de vous et traversent la foule sans recul.',
    awakenedDescription: 'Variante Niv. 4 · Ultime Niv. 6.',
    maxRank: 6,
    variantRank: 4,
    variants: [
      {
        id: 'orbit_var_bastion',
        weaponId: 'orbit',
        name: 'Bastion Ring',
        tagline: '+1 satellite · +14% size · +12% reach · +22% contact damage',
        description: 'Reinforces the slicing perimeter with an extra heavier satellite, wider orbital reach, and faster pass-through hits.',
        tags: ['+1 satellite', '+14% size', '+12% reach'],
        ultimateIds: ['orbit_fortress', 'orbit_magnet'],
      },
      {
        id: 'orbit_var_slingshot',
        weaponId: 'orbit',
        name: 'Kinetic Slingshot',
        tagline: '+36% rotation speed · +8% reach · +20% contact damage',
        description: 'Accelerates orbital angular velocity and expands the outer sweep to slice straight through approaching waves.',
        tags: ['+36% speed', '+8% reach', '+20% damage'],
        ultimateIds: ['orbit_ram', 'orbit_magnet'],
      },
    ],
    ultimates: [
      {
        id: 'orbit_fortress',
        weaponId: 'orbit',
        name: 'Prismatic Fortress',
        tagline: '6 crystals · 2 linked laser barriers · Intercepts projectiles',
        description: 'Forms 2 counter-rotating rings of 3 crystals. Continuous high-energy laser conduits join adjacent satellites at their core, slicing crossing foes (88% orbit DMG) and vaporizing incoming enemy shots and arrows on contact.',
        tags: ['6 satellites', 'Laser fence', 'Blocks shots'],
      },
      {
        id: 'orbit_magnet',
        weaponId: 'orbit',
        name: 'Pulsing Eclipse',
        tagline: 'Orbital expansion + compression wave',
        description: 'Satellites expand then snap inward, pulling in enemies and dark liquid shards.',
        tags: ['Rhythmic pull', '+65% attractor', 'Cross-branch'],
      },
      {
        id: 'orbit_ram',
        weaponId: 'orbit',
        name: 'Piercing Sling',
        tagline: 'Surging pass-through sweeps + shock bursts',
        description: 'Satellites surge outward through packs without knockback and emit shock bursts every 3rd slice.',
        tags: ['Outward surge', 'Shock bursts', 'Damage ×1.9'],
      },
    ],
  },
  familiar: {
    id: 'familiar',
    category: 'weapon',
    rarity: 'rare',
    shortName: 'Drones',
    title: 'Sentinelles autonomes',
    description: 'Des drones orbitaux verrouillent et tirent en continu sur les menaces proches.',
    awakenedDescription: 'Variante Niv. 5 · Ultime Niv. 7.',
    maxRank: 7,
    variantRank: 5,
    variants: [
      {
        id: 'familiar_var_swarm',
        weaponId: 'familiar',
        name: 'Escadrille Légère',
        tagline: '+1 drone · +20% cadence de tir',
        description: 'Ajoute un drone rapide qui arrose la zone en continu.',
        tags: ['+1 drone', '+20% cadence', 'Tir rapide'],
        ultimateIds: ['familiar_swarm', 'familiar_artillery'],
      },
      {
        id: 'familiar_var_artillery',
        weaponId: 'familiar',
        name: 'Noyau Explosif',
        tagline: '+28% dégâts · Tirs à onde de zone',
        description: 'Équipe vos drones de tirs lourds qui explosent à l’impact.',
        tags: ['+28% dégâts', 'Explosion', 'Calibre lourd'],
        ultimateIds: ['familiar_artillery'],
      },
      {
        id: 'familiar_var_tether',
        weaponId: 'familiar',
        name: 'Liens Lasers',
        tagline: 'Faisceaux tranchants autour des drones',
        description: 'Relie vos drones par des arcs d’énergie qui découpent les ennemis proches.',
        tags: ['Rayon actif', '+15% portée', 'Défense'],
        ultimateIds: ['familiar_web', 'familiar_artillery'],
      },
    ],
    ultimates: [
      {
        id: 'familiar_swarm',
        weaponId: 'familiar',
        name: 'Drone Squadron',
        tagline: '6 sentinels · Piercing twin volleys',
        description: 'Six agile sentinels blanketing the battlefield in rapid piercing twin volleys.',
        tags: ['6 sentinels', 'Twin volleys', 'Pierce ×3'],
      },
      {
        id: 'familiar_artillery',
        weaponId: 'familiar',
        name: 'Relay Prisms',
        tagline: '4 heavy explosive pods · Shot relay',
        description: 'Armored artillery pods firing shock-dome shells that duplicate passing player lances.',
        tags: ['Shot relay', 'Shock domes', 'Damage ×2.2'],
      },
      {
        id: 'familiar_web',
        weaponId: 'familiar',
        name: 'Prism Web',
        tagline: '5 drones · Active laser pentagram + core spokes',
        description: 'Links all 5 drones into a perimeter laser pentagram (128% DMG) plus 5 central spokes tied to your Tesseract (108% DMG), continuously slicing every enemy that crosses a conduit.',
        tags: ['5-node web', 'Laser conduits', 'Zone shredder'],
      },
    ],
  },
  disc: {
    id: 'disc',
    category: 'weapon',
    rarity: 'common',
    shortName: 'Chakram',
    title: 'Disque à ricochets',
    description: 'Scie les ennemis en ligne, rebondit sur les piliers et revient vers vous.',
    awakenedDescription: 'Variante Niv. 3 · Ultime Niv. 5.',
    maxRank: 5,
    variantRank: 3,
    variants: [
      {
        id: 'disc_var_orbit',
        weaponId: 'disc',
        name: 'Courbe Retour',
        tagline: '+25% taille · Trajectoire large',
        description: 'Agrandit la lame et élargit son arc de retour pour faucher plus d’ennemis.',
        tags: ['+25% taille', 'Arc large', 'Multi-coups'],
        ultimateIds: ['disc_boomerang', 'disc_spin'],
      },
      {
        id: 'disc_var_shatter',
        weaponId: 'disc',
        name: 'Rebond Fractal',
        tagline: '+2 rebonds · +20% vitesse de disque',
        description: 'Multiplie les ricochets angulaires dans la foule pour saturer le secteur.',
        tags: ['+2 rebonds', '+20% vitesse', 'Ricochets'],
        ultimateIds: ['disc_fractal', 'disc_spin'],
      },
    ],
    ultimates: [
      {
        id: 'disc_boomerang',
        weaponId: 'disc',
        name: 'Scie Boomerang',
        tagline: '2 disques géants en aller-retour',
        description: 'Deux grands chakrams tracent une large parabole et reviennent sur votre axe.',
        tags: ['2 scies géantes', 'Aller-retour', 'Coups continus'],
      },
      {
        id: 'disc_fractal',
        weaponId: 'disc',
        name: 'Disque Fractal',
        tagline: 'Se divise en mini-lames à chaque rebond',
        description: 'Chaque ricochet libère des mini-disques qui traversent la mêlée.',
        tags: ['Division ×2', '8 rebonds', 'Pluie de lames'],
      },
      {
        id: 'disc_spin',
        weaponId: 'disc',
        name: 'Toupie Vortex',
        tagline: 'Se fige sur la foule et découpe en zone',
        description: 'Reste en rotation rapide sur le plus gros paquet ennemi pour le broyer.',
        tags: ['Zone fixe', 'DPS continu', 'Croisement'],
      },
    ],
  },
  arc: {
    id: 'arc',
    category: 'weapon',
    rarity: 'rare',
    shortName: 'Arc',
    title: 'Éclairs en chaîne',
    description: 'Foudre instantanée qui saute d’un ennemi à l’autre et les étourdit.',
    awakenedDescription: 'Variante Niv. 4 · Ultime Niv. 6.',
    maxRank: 6,
    variantRank: 4,
    variants: [
      {
        id: 'arc_var_chain',
        weaponId: 'arc',
        name: 'Haute Tension',
        tagline: '+2 sauts d’éclair · +15% portée',
        description: 'Allonge les arcs pour que chaque décharge traverse toute une vague.',
        tags: ['+2 sauts', '+15% portée', 'Chaîne'],
        ultimateIds: ['arc_storm', 'arc_dipole'],
      },
      {
        id: 'arc_var_polar',
        weaponId: 'arc',
        name: 'Champ Aimanté',
        tagline: '+18% dégâts · Regroupe les cibles',
        description: 'Attire les ennemis électrocutés les uns vers les autres pour les écraser.',
        tags: ['+18% dégâts', 'Attraction', 'Pack'],
        ultimateIds: ['arc_dipole'],
      },
      {
        id: 'arc_var_web',
        weaponId: 'arc',
        name: 'Toile Statique',
        tagline: 'Laisse des fils électriques ralentissants',
        description: 'Tend de courts fils électriques au sol qui freinent ceux qui vous poursuivent.',
        tags: ['Fil électrique', '-25% vitesse', 'Contrôle'],
        ultimateIds: ['arc_lattice', 'arc_dipole'],
      },
    ],
    ultimates: [
      {
        id: 'arc_storm',
        weaponId: 'arc',
        name: 'Resonant Storm',
        tagline: '12 jumps · 0.6s stun · +6% ramp + overload rings',
        description: 'Twin lightning arcs chaining 12 enemies with +6% escalating damage per jump and thunder bursts.',
        tags: ['12 jumps', '0.6s stun', '+6% ramp'],
      },
      {
        id: 'arc_dipole',
        weaponId: 'arc',
        name: 'Dipole Crush',
        tagline: 'Violent magnetic collapse + 3D shock dome',
        description: 'Implodes polarized clusters into one point and detonates an electric 3D shock dome.',
        tags: ['Heavy implosion', '3D shock dome', 'Damage ×1.6'],
      },
      {
        id: 'arc_lattice',
        weaponId: 'arc',
        name: 'Lattice Grid',
        tagline: 'Closed Tesla polygon + pulsing electric field',
        description: 'Weaves a closed electrified lattice that traps enemies and pulses shockwaves across the sector.',
        tags: ['Polygon cage', '2.6s duration', 'Pulse shock'],
      },
    ],
  },
  quake: {
    id: 'quake',
    category: 'weapon',
    rarity: 'epic',
    shortName: 'Onde',
    title: 'Choc circulaire',
    description: 'Repousse les ennemis autour de vous et brise leur armure (+20% dégâts subis).',
    awakenedDescription: 'Variante Niv. 4 · Ultime Niv. 5.',
    maxRank: 5,
    variantRank: 4,
    variants: [
      {
        id: 'quake_var_compress',
        weaponId: 'quake',
        name: 'Noyau Sismique',
        tagline: '+15% rayon · Fissure plus forte',
        description: 'Élargit le cercle de choc et fragilise davantage l’armure des cibles.',
        tags: ['+15% rayon', 'Fissure armure', 'Choc lourd'],
        ultimateIds: ['quake_triple', 'quake_echo'],
      },
      {
        id: 'quake_var_mantle',
        weaponId: 'quake',
        name: 'Onde Résonante',
        tagline: '-12% recharge · Double réplique',
        description: 'Enchaîne les pulsations plus vite avec une réplique concentrique.',
        tags: ['-12% recharge', 'Réplique', 'Contrôle'],
        ultimateIds: ['quake_echo', 'quake_gravity'],
      },
    ],
    ultimates: [
      {
        id: 'quake_triple',
        weaponId: 'quake',
        name: 'Seismic Implosion',
        tagline: 'Pull-in + 0.8s stun + twin 3D shock domes',
        description: 'Draws the horde inward, stuns survivors for 0.8s, and crushes bosses with twin 3D shock domes.',
        tags: ['Pull then blast', '0.8s stun', '+45% boss DMG'],
      },
      {
        id: 'quake_echo',
        weaponId: 'quake',
        name: 'Reverberating Pulse',
        tagline: 'Aftershocks on elites & heavy units',
        description: 'Every colossus or elite struck emits a secondary seismic aftershock.',
        tags: ['Chain aftershocks', 'Bonus damage', 'Cross-branch'],
      },
      {
        id: 'quake_gravity',
        weaponId: 'quake',
        name: 'Gravitational Pulse',
        tagline: 'Giant gravity crush · -55% slow + tremor ticks',
        description: 'Crushes enemy movement across an expanded radius while pulsing heavy gravity waves.',
        tags: ['-55% slow', 'Giant radius', 'Total control'],
      },
    ],
  },
  mortar: {
    id: 'mortar',
    category: 'weapon',
    rarity: 'epic',
    shortName: 'Monolithe',
    title: 'Chute de dalles',
    description: 'Fait tomber des blocs lourds du ciel pour écraser les groupes compacts.',
    awakenedDescription: 'Variante Niv. 5 · Ultime Niv. 7.',
    maxRank: 7,
    variantRank: 5,
    variants: [
      {
        id: 'mortar_var_quarry',
        weaponId: 'mortar',
        name: 'Carrière rapide',
        tagline: '-12% recharge · -15% taille',
        description: 'Fait tomber un bloc plus compact et réduit son délai de recharge.',
        tags: ['-12% recharge', '-15% taille'],
        ultimateIds: ['mortar_rain', 'mortar_barricade'],
      },
      {
        id: 'mortar_var_colossus',
        weaponId: 'mortar',
        name: 'Dalle Colossale',
        tagline: '+28% zone · +25% dégâts d’impact',
        description: 'Alourdit chaque bloc pour écraser une zone bien plus large.',
        tags: ['+28% zone', '+25% dégâts', 'Impact lourd'],
        ultimateIds: ['mortar_barricade', 'mortar_titan'],
      },
    ],
    ultimates: [
      {
        id: 'mortar_rain',
        weaponId: 'mortar',
        name: 'Seismic Domino',
        tagline: '3 cascading monoliths · Chained shockwaves',
        description: 'Drops 3 rapid monoliths in tight sequence across dense clusters with chained seismic blasts.',
        tags: ['3 monoliths', 'Cascade shock', 'Anti-horde'],
      },
      {
        id: 'mortar_barricade',
        weaponId: 'mortar',
        name: 'Resonant Monoliths',
        tagline: 'Planted 5s bastion · Pulses shockwaves & blocks shots',
        description: 'Plants a towering monolith that blocks enemies and hostile orbs while radiating seismic pulses.',
        tags: ['5s bastion', 'Blocks orbs', 'Cross-branch'],
      },
      {
        id: 'mortar_titan',
        weaponId: 'mortar',
        name: 'Titan Meteor',
        tagline: '1 colossal monolith ×2.4 · 4.5s burning crater',
        description: 'Drops a gigantic critical-impact monolith leaving a glowing 4.5s seismic crater.',
        tags: ['Damage ×2.4', 'Giant radius', '4.5s crater'],
      },
    ],
  },
  pylon: {
    id: 'pylon',
    category: 'weapon',
    rarity: 'epic',
    shortName: 'Pylône',
    title: 'Tourelle d’arcs',
    description: 'Pose une tourelle qui foudroie les cibles et dévie les vagues autour d’elle.',
    awakenedDescription: 'Variante Niv. 5 · Ultime Niv. 7.',
    maxRank: 7,
    variantRank: 5,
    variants: [
      {
        id: 'pylon_var_gravity',
        weaponId: 'pylon',
        name: 'Gravity Anchor',
        tagline: '+20% field radius · Inward gravitational pull',
        description: 'Turns each pylon into a localized gravity well holding threats inside its arc zone.',
        tags: ['+20% radius', 'Gravity pull', 'Zone control'],
        ultimateIds: ['pylon_blackhole', 'pylon_overclock'],
      },
      {
        id: 'pylon_var_network',
        weaponId: 'pylon',
        name: 'Network Spire',
        tagline: '+1 active pylon · Faster arc discharges',
        description: 'Allows simultaneous pylons to fire faster geodesic arcs across a broader perimeter.',
        tags: ['+1 pylon', '+25% arc rate', 'Grid network'],
        ultimateIds: ['pylon_overclock', 'pylon_wall'],
      },
    ],
    ultimates: [
      {
        id: 'pylon_blackhole',
        weaponId: 'pylon',
        name: 'Geometric Black Hole',
        tagline: 'Strong vortex + final implosion',
        description: 'Pulls enemies tightly to its center before detonating at the end of its cycle.',
        tags: ['Pull ×2.2', 'Final implosion', 'Extended radius'],
      },
      {
        id: 'pylon_overclock',
        weaponId: 'pylon',
        name: 'Overclock Relay',
        tagline: '+45% cadence · Drains all dark liquid',
        description: 'Standing near the pylon boosts fire rate, heals you, and vacuums sector XP.',
        tags: ['+45% cadence', 'XP vortex', 'Cross-branch'],
      },
      {
        id: 'pylon_wall',
        weaponId: 'pylon',
        name: 'Prismatic Matrix',
        tagline: 'Laser barriers + 4-target chain arcs',
        description: 'Links your active pylons with slicing laser walls while firing cascading 4-jump arcs.',
        tags: ['2 active pylons', 'Laser walls', '4-jump arcs'],
      },
    ],
  },
  scythe: {
    id: 'scythe',
    category: 'weapon',
    rarity: 'mythic',
    shortName: 'Égide',
    title: 'Pointe de diamant',
    description: 'Fait apparaître un spike de losange allongé qui s’étend rapidement en 0,16 s puis tranche violemment sur 180° en 0,25 s.',
    awakenedDescription: 'Variante Niv. 4 · Ultime Niv. 6.',
    maxRank: 6,
    variantRank: 4,
    variants: [
      {
        id: 'scythe_var_bulwark',
        weaponId: 'scythe',
        name: 'Rempart Large',
        tagline: '+25% largeur d’arc · Recul massif',
        description: 'Élargit la vague de cristal pour repousser tout un flanc d’un coup.',
        tags: ['+25% largeur', 'Recul fort', 'Bouclier'],
        ultimateIds: ['scythe_whirl', 'scythe_phantom', 'scythe_shatter'],
      },
      {
        id: 'scythe_var_crest',
        weaponId: 'scythe',
        name: 'Arête Tranchante',
        tagline: '+24% dégâts · Brise l’armure',
        description: 'Affûte l’arc pour entailler lourdement les cibles et fissurer leur armure.',
        tags: ['+24% dégâts', 'Brise-armure', 'Tranchant'],
        ultimateIds: ['scythe_execute', 'scythe_shatter', 'scythe_phantom'],
      },
    ],
    ultimates: [
      {
        id: 'scythe_whirl',
        weaponId: 'scythe',
        name: 'Barrier Orbit',
        tagline: '180° frontal sweep',
        description: 'One blade sweeps the entire frontal semicircle.',
        tags: ['Single blade', '180° sweep', 'Continuous push'],
      },
      {
        id: 'scythe_phantom',
        weaponId: 'scythe',
        name: 'Égide Boomerang',
        tagline: 'Double sweep',
        description: 'One blade sweeps 90° and strikes again on return.',
        tags: ['Single blade', 'Round-trip', 'Full pierce'],
      },
      {
        id: 'scythe_execute',
        weaponId: 'scythe',
        name: 'Execution Wall',
        tagline: 'Chain-executes below 30% HP',
        description: 'Any non-boss enemy weakened below 30% HP shatters into a shockwave.',
        tags: ['Execute <30% HP', 'Chain shockwave', '+35% damage'],
      },
      {
        id: 'scythe_shatter',
        weaponId: 'scythe',
        name: 'Égide Éclatée',
        tagline: 'Triggers a local crystal shockwave on kill',
        description: 'Each sweeping kill triggers a local crystal shockwave that slices nearby survivors.',
        tags: ['Kill shockwave', 'AoE burst', 'Crowd shatter'],
      },
    ],
  },
  vortex: {
    id: 'vortex',
    category: 'weapon',
    rarity: 'mythic',
    shortName: 'Vortex',
    title: 'Trou noir gravitationnel',
    description: 'Fait graviter les ennemis et les emporte au loin avec des dégâts continus, puis fond dans le sol en trou de verre dévorant pendant 1.5s.',
    awakenedDescription: 'Variante Niv. 6 · Ultime Niv. 8.',
    maxRank: 8,
    variantRank: 6,
    variants: [
      {
        id: 'vortex_var_horizon',
        weaponId: 'vortex',
        name: 'Event Horizon',
        tagline: '+22% pull radius · +1.2 s rift duration',
        description: 'Expands gravitational capture across a wider sector to trap entire waves.',
        tags: ['+22% radius', '+1.2s duration', 'Deep well'],
        ultimateIds: ['vortex_binary', 'vortex_supernova'],
      },
      {
        id: 'vortex_var_fold',
        weaponId: 'vortex',
        name: 'Spatial Fold',
        tagline: '-18% cooldown · +25% implosion damage',
        description: 'Compresses spacetime recovery so singularities erupt faster and hit harder.',
        tags: ['-18% cooldown', '+25% blast DMG', 'High tempo'],
        ultimateIds: ['vortex_supernova', 'vortex_wormhole'],
      },
    ],
    ultimates: [
      {
        id: 'vortex_binary',
        weaponId: 'vortex',
        name: 'Binary Singularities',
        tagline: 'Twin orbital black holes + tidal shear + final merger',
        description: 'Two orbital singularities spiral inward linked by a gravimetric shear beam before colliding in a twin implosion.',
        tags: ['2 orbital cores', 'Shear beam', 'Merger blast'],
      },
      {
        id: 'vortex_supernova',
        weaponId: 'vortex',
        name: 'Voracious Supernova',
        tagline: 'Prismatic accretion well · Grows on feed → colossal 3D nova',
        description: 'Tilted 3D accretion rings absorb enemy shots and victims to swell the core before detonating in a massive 3D supernova.',
        tags: ['Accretion rings', 'Grows on feed', 'Colossal 3D nova'],
      },
      {
        id: 'vortex_wormhole',
        weaponId: 'vortex',
        name: 'Spacetime Catapult',
        tagline: '3D linked portals · Launches enemies as explosive missiles',
        description: 'A luminous 3D conduit links entry and exit portals, launching sucked foes as high-velocity explosive projectiles.',
        tags: ['3D portal link', 'Living missiles', 'Impact AoE'],
      },
    ],
  },
  whip: {
    id: 'whip',
    category: 'weapon',
    rarity: 'common',
    shortName: 'Fouet',
    title: 'Lame tendue tranchante',
    description: 'Claque automatiquement sur les groupes proches d’un trait tendu qui entaille le sol.',
    awakenedDescription: 'Variante Niv. 4 · Ultime Niv. 6.',
    maxRank: 6,
    variantRank: 4,
    variants: [
      {
        id: 'whip_var_crimson',
        weaponId: 'whip',
        name: 'Corde Sanguine',
        tagline: '+26% dégâts · +18% largeur du fouet',
        description: 'Épaissit le ruban d’énergie pour trancher net les paquets serrés.',
        tags: ['+26% dégâts', '+18% largeur', 'Impact lourd'],
        ultimateIds: ['whip_blood', 'whip_fracture'],
      },
      {
        id: 'whip_var_cyclone',
        weaponId: 'whip',
        name: 'Rafale Croisée',
        tagline: '+24% cadence · +15% portée',
        description: 'Accélère les claquements pour balayer les axes autour du Tesseract.',
        tags: ['+24% cadence', '+15% portée', 'Rapide'],
        ultimateIds: ['whip_tempest', 'whip_fracture'],
      },
    ],
    ultimates: [
      {
        id: 'whip_blood',
        weaponId: 'whip',
        name: 'Fouet Écarlate',
        tagline: 'Double claquement géant · Vol de vie',
        description: 'Claque devant et derrière en même temps avec critiques boostés et soin sur la foule.',
        tags: ['Avant + Arrière', '+2 PV foule', 'Crit ×1.45'],
      },
      {
        id: 'whip_tempest',
        weaponId: 'whip',
        name: 'Fouet Tempête',
        tagline: '4 directions alternées + / × très rapides',
        description: 'Enchaîne des claquements en croix sur les 4 quadrants à haute cadence.',
        tags: ['4 axes', 'Cadence ×1.6', 'Balayage 360°'],
      },
      {
        id: 'whip_fracture',
        weaponId: 'whip',
        name: 'Fouet Faille',
        tagline: 'Sillon brûlant 2× large + vague de lumière',
        description: 'Allonge encore le fouet et grave une faille lumineuse au sol qui explose.',
        tags: ['+65% portée', 'Faille 2×', 'Croisement'],
      },
    ],
  },
  trail: {
    id: 'trail',
    category: 'weapon',
    rarity: 'common',
    shortName: 'Sillage',
    title: 'Ruban prismatique',
    description: 'Déplie un ruban optique sur vos pas (1 s d’ouverture, 7,5 s de durée) qui ralentit et découpe les poursuivants ; les améliorations allongent le ruban et fermer une boucle scelle un polygone.',
    awakenedDescription: 'Variante Niv. 3 · Ultime Niv. 5.',
    maxRank: 5,
    variantRank: 3,
    variants: [
      {
        id: 'trail_var_scorch',
        weaponId: 'trail',
        name: 'Ruban Long',
        tagline: '+35% longueur · +28% dégâts',
        description: 'Allonge nettement vos rubans prismatiques pour verrouiller et découper toute une vague.',
        tags: ['+35% longueur', '+28% dégâts', 'Long sillage'],
        ultimateIds: ['trail_inferno', 'trail_detonate'],
      },
      {
        id: 'trail_var_ribbon',
        weaponId: 'trail',
        name: 'Double Ruban',
        tagline: '+20% cadence · +22% dégâts',
        description: 'Déploie deux rubans parallèles plus denses dès que vous esquivez.',
        tags: ['+20% cadence', '+22% dégâts', 'Mobilité'],
        ultimateIds: ['trail_mirror', 'trail_detonate'],
      },
    ],
    ultimates: [
      {
        id: 'trail_inferno',
        weaponId: 'trail',
        name: 'Cage Cristalline',
        tagline: 'Mur prismatique 2,5 s · Capture & implosion',
        description: 'Fermer une boucle érige un mur de verre qui attire les ennemis au centre avant d’imploser.',
        tags: ['Mur 2,5 s', 'Attraction', 'Implosion'],
      },
      {
        id: 'trail_detonate',
        weaponId: 'trail',
        name: 'Fouet de Tension',
        tagline: 'Claquement au virage · Tension Shift',
        description: 'Virage serré ou Shift : le sillage claque vers vous et fauche tout sur son passage.',
        tags: ['Virage serré', 'Shift', 'Fauche'],
      },
      {
        id: 'trail_mirror',
        weaponId: 'trail',
        name: 'Tissage Symétrique',
        tagline: 'Double ruban croisé · Nœuds explosifs',
        description: 'Tisse deux rubans en miroir dont chaque croisement éclate et scelle un losange.',
        tags: ['Tissage ×2', 'Nœuds', 'Losanges'],
      },
    ],
  },
  star_boomerang: {
    id: 'star_boomerang',
    category: 'weapon',
    rarity: 'rare',
    shortName: 'Shuriken',
    title: 'Étoile boomerang',
    description: 'Lance un shuriken plat à cinq branches avec une aura météoritique. Ricoche au contact et accélère jusqu’à 5× au retour (recharge en 0.2s à la prise).',
    awakenedDescription: 'Variante Niv. 4 · Ultime Niv. 6.',
    maxRank: 6,
    variantRank: 4,
    variants: [
      {
        id: 'boomerang_var_split',
        weaponId: 'star_boomerang',
        name: 'Étoile Multiple',
        tagline: '+1 shuriken · +18% vitesse de retour',
        description: 'Lance une étoile supplémentaire pour quadriller un angle plus large.',
        tags: ['+1 étoile', 'Retour rapide', 'Zone large'],
        ultimateIds: ['boomerang_prism', 'boomerang_orbit'],
      },
      {
        id: 'boomerang_var_nova',
        weaponId: 'star_boomerang',
        name: 'Astre Lourd',
        tagline: '+28% taille · +25% dégâts au retour',
        description: 'Agrandit l’étoile pour broyer les ennemis lourds sur le chemin du retour.',
        tags: ['+28% taille', '+25% dégâts', 'Recul fort'],
        ultimateIds: ['boomerang_stellar', 'boomerang_orbit'],
      },
    ],
    ultimates: [
      {
        id: 'boomerang_prism',
        weaponId: 'star_boomerang',
        name: 'Prisme Stellaire',
        tagline: 'Se divise en 3 étoiles au retour',
        description: 'Au point le plus loin, l’étoile se scinde en 3 lames qui balayent tout le plan.',
        tags: ['3 étoiles retour', 'Large couverture', 'Perce'],
      },
      {
        id: 'boomerang_orbit',
        weaponId: 'star_boomerang',
        name: 'Danse Orbitale',
        tagline: 'Tourne 3 fois autour de la foule avant de revenir',
        description: 'Exécute 3 rotations rapides sur les groupes denses avant de revenir au Tesseract.',
        tags: ['Orbite 360°', 'Multi-coups', 'Croisement'],
      },
      {
        id: 'boomerang_stellar',
        weaponId: 'star_boomerang',
        name: 'Super-Étoile',
        tagline: 'Étoile géante (+85% taille · +70% dégâts)',
        description: 'Un astre massif au cœur d’énergie pure qui repousse et pulvérise tout.',
        tags: ['+85% taille', '+70% dégâts', 'Choc lourd'],
      },
    ],
  },
  tesseract_mines: {
    id: 'tesseract_mines',
    category: 'weapon',
    rarity: 'rare',
    shortName: 'Mines',
    title: 'Cubes explosifs',
    description: 'Pose des mini-cubes au sol qui s’arment vite et soufflent les groupes.',
    awakenedDescription: 'Variante Niv. 4 · Ultime Niv. 5.',
    maxRank: 5,
    variantRank: 4,
    variants: [
      {
        id: 'mine_var_saturation',
        weaponId: 'tesseract_mines',
        name: 'Champ Dense',
        tagline: '+1 mine par pose · Armement 0.25 s',
        description: 'Sème plus de cubes qui deviennent actifs presque instantanément.',
        tags: ['+1 mine', 'Arme 0.25s', 'Densité'],
        ultimateIds: ['mine_cluster', 'mine_supernova'],
      },
      {
        id: 'mine_var_singularity',
        weaponId: 'tesseract_mines',
        name: 'Charge Gravitaire',
        tagline: '+20% rayon · Aspire avant d’exploser',
        description: 'Attire brièvement les ennemis proches juste avant la détonation.',
        tags: ['+20% rayon', 'Aspiration', 'Noyau lourd'],
        ultimateIds: ['mine_supernova', 'mine_stasis'],
      },
    ],
    ultimates: [
      {
        id: 'mine_cluster',
        weaponId: 'tesseract_mines',
        name: 'Cluster Mines',
        tagline: '5 linked sub-mines · Chain-lightning detonations',
        description: 'Scatters 5 sub-mines that arc high-voltage lightning between neighboring mines on detonation.',
        tags: ['5 sub-mines', 'Lightning chain', 'Anti-horde'],
      },
      {
        id: 'mine_supernova',
        weaponId: 'tesseract_mines',
        name: 'Supernova Mines',
        tagline: '×2.2 radius and concentric 3D shockwaves',
        description: 'Every detonation triggers a giant double shockwave that pulverizes compact waves.',
        tags: ['×2.2 radius', 'Twin 3D wave', 'Cross-branch'],
      },
      {
        id: 'mine_stasis',
        weaponId: 'tesseract_mines',
        name: 'Stasis Mines',
        tagline: 'Extended temporal freeze (3.6 s) on survivors',
        description: 'The blast locks surviving enemies in complete temporal stasis for 3.6 seconds.',
        tags: ['3.6s stasis', 'Crowd control', 'Safe zone'],
      },
    ],
  },
  pendulum: {
    id: 'pendulum',
    category: 'weapon',
    rarity: 'epic',
    shortName: 'Pendule',
    title: 'Losange & brèche spatiale',
    description: 'Balaye la carte et raye le sol d’une brèche qui se referme ; l’Ultime rend la brèche mortelle.',
    awakenedDescription: 'Variante Niv. 5 · Ultime Niv. 7.',
    maxRank: 7,
    variantRank: 5,
    variants: [
      {
        id: 'pendulum_var_joint',
        weaponId: 'pendulum',
        name: 'Chaîne Articulée',
        tagline: '+22% vitesse de balancier · Portée +15%',
        description: 'Accélère le balancement et étire l’arc de la pierre sur un couloir plus long.',
        tags: ['+22% vitesse', '+15% portée', 'Arc rapide'],
        ultimateIds: ['pendulum_chaos', 'pendulum_quake'],
      },
      {
        id: 'pendulum_var_plummet',
        weaponId: 'pendulum',
        name: 'Masse de Basalte',
        tagline: '+28% dégâts · Recul massif',
        description: 'Alourdit le losange de pierre pour broyer les vagues et les projeter loin.',
        tags: ['+28% dégâts', 'Recul massif', 'Impact lourd'],
        ultimateIds: ['pendulum_quake'],
      },
      {
        id: 'pendulum_var_triad',
        weaponId: 'pendulum',
        name: 'Triple Balancier',
        tagline: '+1 pendule · Rotation plus rapide',
        description: 'Ajoute un second balancier synchronisé pour couvrir plusieurs angles.',
        tags: ['+1 pendule', 'Rotation +', 'Couverture'],
        ultimateIds: ['pendulum_chrono', 'pendulum_quake'],
      },
    ],
    ultimates: [
      {
        id: 'pendulum_chaos',
        weaponId: 'pendulum',
        name: 'Chaotic Double Pendulum',
        tagline: 'Supersonic articulated twin bob + razor shock bursts',
        description: 'Links a high-velocity secondary polyhedron that whips in chaotic loops and emits peak shock bursts.',
        tags: ['Twin bob', 'Peak bursts', 'Damage ×1.75'],
      },
      {
        id: 'pendulum_quake',
        weaponId: 'pendulum',
        name: 'Quake Pendulum',
        tagline: 'Titanic mass · Apex 3D slam + rolling tremor rings',
        description: 'Oversized counterweight slams a 3D shock dome at apex and emits rolling stunning tremors along its arc.',
        tags: ['Apex 3D slam', 'Rolling quakes', '0.6s stun'],
      },
      {
        id: 'pendulum_chrono',
        weaponId: 'pendulum',
        name: 'Chrono Sweep',
        tagline: '3 fast pendulums · -45% temporal slow breaches',
        description: 'Three synchronized arms accelerate precession and chill every enemy brushed by their breaches.',
        tags: ['3 pendulums', '-45% slow', 'Temporal lock'],
      },
    ],
  },
  diapason: {
    id: 'diapason',
    category: 'weapon',
    rarity: 'epic',
    shortName: 'Diapason',
    title: 'Anneaux contagieux',
    description: 'Pose des ondes sonores qui explosent à la mort et sautent sur les voisins.',
    awakenedDescription: 'Variante Niv. 6 · Ultime Niv. 8.',
    maxRank: 8,
    variantRank: 6,
    variants: [
      {
        id: 'diapason_var_overtone',
        weaponId: 'diapason',
        name: 'Overtone Cascade',
        tagline: '+1 contagion jump · +20% pulse radius',
        description: 'Amplifies sympathetic vibrations so chain ruptures leap further through dense packs.',
        tags: ['+1 jump', '+20% radius', 'Chain surge'],
        ultimateIds: ['diapason_crescendo', 'diapason_chord'],
      },
      {
        id: 'diapason_var_null',
        weaponId: 'diapason',
        name: 'Null Cadence',
        tagline: 'Pulses slow -30% · +1 initial target marked',
        description: 'Dampens enemy momentum with every harmonic tick while locking more hosts at once.',
        tags: ['-30% slow', '+1 target', 'Dampening'],
        ultimateIds: ['diapason_chord', 'diapason_silence'],
      },
    ],
    ultimates: [
      {
        id: 'diapason_crescendo',
        weaponId: 'diapason',
        name: 'Harmonic Crescendo',
        tagline: 'Escalating harmonic ticks + expanding golden waves',
        description: 'Every pulse and propagation jump escalates harmonic damage (+32% per stack) and widens the shock ring.',
        tags: ['+32% per stack', 'Escalating ticks', 'Wide rupture'],
      },
      {
        id: 'diapason_chord',
        weaponId: 'diapason',
        name: 'Major Chord',
        tagline: '3 simultaneous marks + slicing harmonic triad',
        description: 'Marks 3 enemies and stretches vibrating energy strings between them that slice anything crossing.',
        tags: ['3 targets', 'Energy triangle', 'Cross-branch'],
      },
      {
        id: 'diapason_silence',
        weaponId: 'diapason',
        name: 'Absolute Silence',
        tagline: 'Armor fracture + 1s stun 3D dome & mark refresh',
        description: 'Resonant ticks shred enemy armor and every rupture triggers a colossal 3D silence dome stunning survivors.',
        tags: ['Armor shred', '1s stun dome', 'Mark refresh'],
      },
    ],
  },
  guillotine: {
    id: 'guillotine',
    category: 'weapon',
    rarity: 'epic',
    shortName: 'Guillotine',
    title: 'Arche d’exécution',
    description: 'Slams a heavy obsidian blade straight through dense clusters.',
    awakenedDescription: 'Variant at Lv. 5, Ultimate at Lv. 6.',
    maxRank: 6,
    variantRank: 5,
    variants: [
      {
        id: 'guillotine_var_frame',
        weaponId: 'guillotine',
        name: 'Cadre Large',
        tagline: '+22% zone · Coupe 18% plus rapide',
        description: 'Agrandit l’arche de coupe et accélère la chute de la lame.',
        tags: ['+22% zone', '18% plus vite', 'Large coupe'],
        ultimateIds: ['guillotine_grid', 'guillotine_cross'],
      },
      {
        id: 'guillotine_var_verdict',
        weaponId: 'guillotine',
        name: 'Coupe Chirurgicale',
        tagline: '+30% dégâts au centre · Brise l’armure',
        description: 'Concentre la coupe sur l’axe central pour fendre les boss et élites.',
        tags: ['+30% dégâts', 'Brise-armure', 'Anti-boss'],
        ultimateIds: ['guillotine_cross', 'guillotine_execute'],
      },
    ],
    ultimates: [
      {
        id: 'guillotine_grid',
        weaponId: 'guillotine',
        name: 'Grille de Coupe',
        tagline: 'Double axe orthogonal simultané',
        description: 'Tranche tout un secteur en croix sur les deux axes en même temps.',
        tags: ['Double axe', 'Rayon max. 6,4 m', '4 quadrants'],
      },
      {
        id: 'guillotine_cross',
        weaponId: 'guillotine',
        name: 'Double Guillotine',
        tagline: 'Deux coupes en X + aspiration centrale',
        description: 'Enchaîne une seconde coupe diagonale qui ramène les survivants au centre.',
        tags: ['Double X', 'Aspiration', 'Croisement'],
      },
      {
        id: 'guillotine_execute',
        weaponId: 'guillotine',
        name: 'Exécution 4D',
        tagline: 'Verrouille Boss/Élites · ×2.35 crit · Achève <38% PV',
        description: 'Se referme sur le plus gros ennemi avec un critique massif et brise net ceux sous 38% PV.',
        tags: ['Achève <38% PV', '×2.35 boss', 'Précision'],
      },
    ],
  },
  minkowski: {
    id: 'minkowski',
    category: 'weapon',
    rarity: 'mythic',
    shortName: 'Miroirs',
    title: 'Clones diffractés autonomes',
    description: 'Invoque des clones (+1 max/Niv) qui restent actifs à toute distance (-10% vit/PV, -20% dégâts).',
    awakenedDescription: 'Variante Niv. 6 · Ultime Niv. 8.',
    maxRank: 8,
    variantRank: 6,
    variants: [
      {
        id: 'minkowski_var_trail',
        weaponId: 'minkowski',
        name: 'Essaim Miroir',
        tagline: 'Invocation rapide · Rayon de provocation +22%',
        description: 'Fabrique vos doubles plus vite pour attirer les vagues loin de vous.',
        tags: ['Spawn rapide', '+22% aggro', 'Frontline'],
        ultimateIds: ['minkowski_army', 'minkowski_converge'],
      },
      {
        id: 'minkowski_var_paradox',
        weaponId: 'minkowski',
        name: 'Paradoxe Instable',
        tagline: '+28% dégâts des clones · Explosions renforcées',
        description: 'Surcharge chaque double pour des tirs et explosions de mort plus violents.',
        tags: ['+28% dégâts', 'Explosion +', 'Impact'],
        ultimateIds: ['minkowski_converge', 'minkowski_implosion'],
      },
    ],
    ultimates: [
      {
        id: 'minkowski_army',
        weaponId: 'minkowski',
        name: 'Reflection Army',
        tagline: 'Twin summon · Up to 10 clones + homing shards',
        description: 'Summons two autonomous doubles per cycle up to 10 active clones firing homing prismatic shards.',
        tags: ['Twin summon', '10 max clones', 'Homing shards'],
      },
      {
        id: 'minkowski_converge',
        weaponId: 'minkowski',
        name: 'Temporal Convergence',
        tagline: '+22% size · +30% HP · Synced surge wave',
        description: 'Reinforces clone size and HP; every 3.6 s all doubles charge in unison with fusion waves.',
        tags: ['+22% size', '+30% HP', 'Cross-branch'],
      },
      {
        id: 'minkowski_implosion',
        weaponId: 'minkowski',
        name: 'Chrono Implosion',
        tagline: '+30% size · +45% HP · 0.7s stun & 4D blasts',
        description: 'Turns doubles into giant juggernauts that flash-freeze foes and detonate in 4D blasts.',
        tags: ['+30% size', '+45% HP', '0.7s freeze'],
      },
    ],
  },
  prism_array: {
    id: 'prism_array',
    category: 'weapon',
    rarity: 'mythic',
    shortName: 'Prisme',
    title: 'Prisme Céleste',
    description: 'Invoque un Prisme céleste qui descend en 1 s, traque vite sa cible pendant 2 s puis continue de la suivre 2× plus lentement durant son rayon Bifröst (1,1 s) en laissant une marque 4 s.',
    awakenedDescription: 'Prisme céleste éveillé déclenchant une frappe Bifröst titanesque aux dégâts colossaux.',
    maxRank: 6,
    variantRank: 4,
    variants: [
      {
        id: 'prism_var_network',
        weaponId: 'prism_array',
        name: 'Réseau Spectral',
        tagline: '+1 prisme · Relais entre prismes',
        description: 'Permet de maintenir un prisme céleste supplémentaire.',
        tags: ['+1 prisme', 'Relais spectral', 'Couverture'],
        ultimateIds: ['prism_cathedral', 'prism_supernova'],
      },
      {
        id: 'prism_var_lens',
        weaponId: 'prism_array',
        name: 'Lentille Focale',
        tagline: 'Verrouille Boss/Élites · +35% crit',
        description: 'Concentre la frappe céleste pour augmenter les dégâts de 22 %.',
        tags: ['Focus Boss', '+35% crit', 'Précision'],
        ultimateIds: ['prism_singularity_beam', 'prism_supernova'],
      },
    ],
    ultimates: [
      {
        id: 'prism_cathedral',
        weaponId: 'prism_array',
        name: 'Cathédrale de Lumière',
        tagline: '4 prismes reliés par lasers permanents',
        description: 'Déploie 4 octaèdres connectés en continu par des faisceaux spectraux tranchants.',
        tags: ['4 prismes', 'Lasers continus', 'Maillage'],
      },
      {
        id: 'prism_supernova',
        weaponId: 'prism_array',
        name: 'Supernova Chromatique',
        tagline: 'Explosion en 8 rayons toutes les 3 s',
        description: 'Chaque prisme décharge une étoile de 8 rayons spectraux perforants toutes les 3 secondes.',
        tags: ['8 rayons', 'Cycle 3 s', 'Nova'],
      },
      {
        id: 'prism_singularity_beam',
        weaponId: 'prism_array',
        name: 'Faisceau Singulier',
        tagline: 'Méga-rayon continu fusionné sur le plus gros ennemi',
        description: 'Fusionne la puissance des prismes en un rayon continu dévastateur sur la cible la plus massive.',
        tags: ['Méga-rayon', 'Anti-Boss', 'Continu'],
      },
    ],
  },
  hyperfold: {
    id: 'hyperfold',
    category: 'weapon',
    rarity: 'mythic',
    shortName: 'Focus 4D',
    title: 'Focus 4D',
    description: 'Matérialise 6 octaèdres tronqués autour du joueur en 1 s (+1 par niveau) qui fusent dans toutes les directions, traquent et pulvérisent les formes proches.',
    awakenedDescription: 'Focalisation hyperdimensionnelle absolue (+4 polygones, homing décuplé).',
    maxRank: 6,
    variantRank: 4,
    variants: [
      {
        id: 'focus_var_resonance',
        weaponId: 'hyperfold',
        name: 'Résonance Octaédrique',
        tagline: '+25% vitesse · Onde de choc polygonale',
        description: 'Les octaèdres tronqués vibrent à haute fréquence, accélérant leur vol et déclenchant des ondes de choc dévastatrices à l’impact.',
        tags: ['+25% vitesse', 'Onde de choc', 'Dégâts accrus'],
        ultimateIds: ['focus_ult_supercluster', 'focus_ult_singularity'],
      },
      {
        id: 'focus_var_prism',
        weaponId: 'hyperfold',
        name: 'Focalisation Solaire',
        tagline: '+35% rayon d’explosion · Implosion thermique',
        description: 'Amplifie la masse géométrique des octaèdres, élargissant considérablement le souffle thermique de leurs détonations.',
        tags: ['+35% zone', 'Implosion', 'Brûlure'],
        ultimateIds: ['focus_ult_hypernova', 'focus_ult_chronostasis'],
      },
    ],
    ultimates: [
      {
        id: 'focus_ult_supercluster',
        weaponId: 'hyperfold',
        name: 'Super-Amas 4D',
        tagline: '+4 polygones (15 au total) · Fragmentation en mini-tétraèdres',
        description: 'Déploie 15 octaèdres tronqués qui se fragmentent chacun à l’impact en 3 mini-tétraèdres traqueurs explosifs.',
        tags: ['+4 polygones (15)', 'Fragmentation ×3', 'Homing'],
      },
      {
        id: 'focus_ult_singularity',
        weaponId: 'hyperfold',
        name: 'Cœur de Singularité',
        tagline: '+4 polygones (15 au total) · Micro-vortex d’effondrement',
        description: 'Déploie 15 octaèdres tronqués qui génèrent chacun un micro-vortex gravitationnel aspirant et écrasant les ennemis.',
        tags: ['+4 polygones (15)', 'Micro-vortex', 'Contrôle'],
      },
      {
        id: 'focus_ult_hypernova',
        weaponId: 'hyperfold',
        name: 'Hypernova Géométrique',
        tagline: '+4 polygones (15 au total) · Réactions en chaîne cataclysmiques',
        description: 'Déploie 15 octaèdres tronqués dont les détonations thermonucléaires déclenchent des réactions en chaîne massives.',
        tags: ['+4 polygones (15)', 'Réaction en chaîne', 'Zone colossale'],
      },
      {
        id: 'focus_ult_chronostasis',
        weaponId: 'hyperfold',
        name: 'Stase Hyperdimensionnelle',
        tagline: '+4 polygones (15 au total) · Gel 4D & Fracture d’armure',
        description: 'Déploie 15 octaèdres tronqués qui cristallisent l’espace-temps à l’impact, gelant les cibles pendant 2.5s.',
        tags: ['+4 polygones (15)', 'Gel 2.5s', 'Amplification dégâts'],
      },
    ],
  },
  solar_beam: {
    id: 'solar_beam',
    category: 'weapon',
    rarity: 'mythic',
    shortName: 'Solar',
    title: 'Concentration solaire',
    description: 'Ancré dans l’espace, crée un trou de lumière jaune-orange qui accumule l’énergie en 1,1 s puis libère un faisceau solaire violent pendant 3,2 s (bloque tirs et lasers ennemis au centre, CD 7,2 s).',
    awakenedDescription: 'Rayonnement coronal bifrost (+50% largeur, balayage 90°, blocage tirs/lasers, embrasement total).',
    maxRank: 6,
    variantRank: 4,
    variants: [
      {
        id: 'solar_beam_var_focal',
        weaponId: 'solar_beam',
        name: 'Focale Double',
        tagline: '+35% largeur · Faisceaux convergents',
        description: 'Dédouble l’ouverture optique pour balayer une zone thermique plus large avec une convergence amplifiée.',
        tags: ['+35% largeur', 'Convergence', 'Dégâts accrus'],
        ultimateIds: ['solar_beam_ult_bifrost', 'solar_beam_ult_singularity'],
      },
      {
        id: 'solar_beam_var_corona',
        weaponId: 'solar_beam',
        name: 'Éruption Coronaire',
        tagline: 'Sol en fusion persistant 4,5 s · Novae au kill',
        description: 'Le rayon laisse une traînée de roche en fusion pendant 4,5 s et les ennemis calcinés explosent en novae solaires.',
        tags: ['Sol en fusion 4,5s', 'Novae au kill', 'Zone thermique'],
        ultimateIds: ['solar_beam_ult_bifrost', 'solar_beam_ult_singularity'],
      },
    ],
    ultimates: [
      {
        id: 'solar_beam_ult_bifrost',
        weaponId: 'solar_beam',
        name: 'Bifrost Solaire',
        tagline: 'Largeur 6 u · Balayage 90° · ×2 dégâts boss',
        description: 'Élargit le rayon à 6 unités, pivote dans un cône de 90° (±45°), vaporise tirs/lasers ennemis au centre et double les dégâts sur les boss.',
        tags: ['Largeur 6 unités', 'Balayage 90°', '×2 dégâts boss'],
      },
      {
        id: 'solar_beam_ult_singularity',
        weaponId: 'solar_beam',
        name: 'Singularité d’Hélios',
        tagline: 'Effondrement optique final · Implosion gravitationnelle 8,5 m',
        description: 'À la fin du tir, l’ouverture s’effondre sur elle-même en un trou noir optique qui aspire et broie les formes de vie.',
        tags: ['Effondrement final', 'Implosion 8,5 m', 'Aspiration massive'],
      },
    ],
  },
  kaleideod: {
    id: 'kaleideod',
    category: 'weapon',
    rarity: 'mythic',
    shortName: 'KaléideoD',
    title: 'KaléideoD',
    description: '13 à 15 fragments de verre brisé instables tombant du ciel et se téléportant fréquemment, tirant des rayons prismatiques colorés changeant de cible à chaque tir pendant 5 s (ralentit avec récupération sur 1 s, +18 % DÉG & -0,22 s CD/niv).',
    awakenedDescription: 'Dédoublement kaléidoscopique absolu (15 fragments de verre brisé aériens instables, dôme laser et supernovae de miroirs).',
    maxRank: 6,
    variantRank: 4,
    variants: [
      {
        id: 'kaleideod_var_prism_chime',
        weaponId: 'kaleideod',
        name: 'Diapason Réfractif',
        tagline: '+2 ricochets · Dérèglement en chaîne',
        description: 'Les faisceaux aiguilles ricochent entre les ennemis, propageant le dérèglement harmonique à travers toute la nuée.',
        tags: ['+2 ricochets', 'Dérèglement en chaîne', 'Contrôle'],
        ultimateIds: ['kaleideod_ult_cathedral', 'kaleideod_ult_supernova'],
      },
      {
        id: 'kaleideod_var_fractal_phase',
        weaponId: 'kaleideod',
        name: 'Déphasage Fractal',
        tagline: 'Téléportation aérienne fréquente · Flashs de distorsion',
        description: 'Les plaques se repositionnent agressivement toutes les 1,2 s au-dessus des grappes ennemies en émettant des ondes de choc.',
        tags: ['Téléportation 1,2s', 'Onde de choc', 'Mobilité aérienne'],
        ultimateIds: ['kaleideod_ult_cathedral', 'kaleideod_ult_supernova'],
      },
    ],
    ultimates: [
      {
        id: 'kaleideod_ult_cathedral',
        weaponId: 'kaleideod',
        name: 'Cathédrale de Verre',
        tagline: 'Barrière prismatique aérienne · Découpe & ralentit dessous (toutes les 0,28 s)',
        description: 'Relie les fragments actifs entre eux par des conduits prismatiques et des rideaux laser jusqu’au sol. Dès 3 fragments actifs, toute la zone sous la voûte subit des dégâts continus toutes les 0,28 s et est ralentie (récup. 0,5 s).',
        tags: ['Voûte laser 3D', 'Dégâts 0,28 s', 'Ralentissement'],
      },
      {
        id: 'kaleideod_ult_supernova',
        weaponId: 'kaleideod',
        name: 'Supernova Kaléidoscopique',
        tagline: 'Éclatement en 6 miroirs traqueurs à la mort des cibles',
        description: 'Chaque ennemi déréglé qui périt explose en 6 éclats de verre homing qui fondent sur les formes adjacentes.',
        tags: ['6 éclats homing / kill', 'Réactions en chaîne', 'Dégâts colossaux'],
      },
    ],
  },
  barrier_3d: {
    id: 'barrier_3d',
    category: 'weapon',
    rarity: 'epic',
    shortName: 'Barrière 3D',
    title: 'Rempart Polygonal',
    description: 'Fait surgir du sol de fines parois prismatiques translucides (100 PV + 100 PV/niv., brisables en éclats) orientées face à la menace (1 s d’émergence, 5 s à 10 s de maintien), bloquant les ennemis, infligeant de légers dégâts au contact et faisant ricocher les projectiles. Recharge après disparition.',
    awakenedDescription: 'Variante Niv. 4 · Ultime Niv. 6.',
    maxRank: 6,
    variantRank: 4,
    variants: [
      {
        id: 'barrier_var_citadel',
        weaponId: 'barrier_3d',
        name: 'Rempart Continu',
        tagline: '+1 segment · +35% PV mur · +25% éruption',
        description: 'Soude toujours les pans en un long mur incurvé massif face aux ennemis avec paroi plus haute, +35% PV et dégâts accrus.',
        tags: ['+1 segment', '+35% PV mur', '+25% dégâts'],
        ultimateIds: ['barrier_ult_fortress', 'barrier_ult_mirror'],
      },
      {
        id: 'barrier_var_perimeter',
        weaponId: 'barrier_3d',
        name: 'Enceinte Dispersée',
        tagline: '+1 segment · Flancs multiples · -22% recharge',
        description: 'Déploie plusieurs murs distincts tout autour de l’arène pour forcer les vagues à contourner et accélère les ricochets.',
        tags: ['+1 segment', '-22% recharge', 'Multi-murs'],
        ultimateIds: ['barrier_ult_mirror', 'barrier_ult_prism_cage'],
      },
    ],
    ultimates: [
      {
        id: 'barrier_ult_fortress',
        weaponId: 'barrier_3d',
        name: 'Bastion Sismique',
        tagline: 'Ondes de choc toutes les 1,4 s depuis les murs',
        description: 'Chaque barrière dressée pulse régulièrement des secousses cinétiques qui repoussent et brisent les assaillants proches.',
        tags: ['Ondes 1,4 s', 'Contrôle de foule', 'Rempart actif'],
      },
      {
        id: 'barrier_ult_mirror',
        weaponId: 'barrier_3d',
        name: 'Mur Réfracteur',
        tagline: 'Ricochets doublés (+1 lance) · Renvoi des tirs ennemis',
        description: 'Chaque projectile qui ricoche sur la paroi se dédouble en éclat prismatique et contre-attaque les orbes hostiles.',
        tags: ['Ricochet ×2', 'Déflexion active', 'Contre-salve'],
      },
      {
        id: 'barrier_ult_prism_cage',
        weaponId: 'barrier_3d',
        name: 'Enceinte Prismatique',
        tagline: '8 segments complets reliés par faisceaux tranchants',
        description: 'Érige tout l’octogone complet autour de vous et relie ses arêtes par des liens lumineux tranchants.',
        tags: ['Octogone complet', 'Liens lasers', 'Forteresse 360°'],
      },
    ],
  },
  cube_volley: {
    id: 'cube_volley',
    category: 'weapon',
    rarity: 'common',
    shortName: 'Salve Cubique',
    title: 'Arc de cubes blancs',
    description: 'Projette 3 petits cubes blancs en arc de cercle qui se brisent au premier contact sans perforation ni explosion.',
    awakenedDescription: 'Variante Niv. 4 · Ultime Niv. 6.',
    maxRank: 6,
    variantRank: 4,
    variants: [
      {
        id: 'cube_var_choke',
        weaponId: 'cube_volley',
        name: 'Tight Choke',
        tagline: '0.62× cone · +18% velocity · +22% damage',
        description: 'Narrows the scatter cone for concentrated kinetic bursts at higher projectile velocity.',
        tags: ['Tight cone', '+18% speed', '+22% damage'],
        ultimateIds: ['cube_ult_narrow4', 'cube_ult_twin_burst', 'cube_ult_ricochet'],
      },
      {
        id: 'cube_var_fan',
        weaponId: 'cube_volley',
        name: 'Wide Fan',
        tagline: '+1 cube · 1.28× arc · -16% cooldown',
        description: 'Adds an extra cube to every fan and accelerates trigger cadence across wide arcs.',
        tags: ['+1 cube', 'Wide arc', '+16% cadence'],
        ultimateIds: ['cube_ult_wide6', 'cube_ult_gatling', 'cube_ult_nova_ring'],
      },
    ],
    ultimates: [
      {
        id: 'cube_ult_wide6',
        weaponId: 'cube_volley',
        name: 'Six-Cube Arc',
        tagline: '6 cubes per shot · Wide sweeping 68° fan',
        description: 'Unleashes 6 crisp white cubes in a broad arc covering wide enemy waves.',
        tags: ['6 cubes', 'Wide 68° arc', 'Clean hit'],
      },
      {
        id: 'cube_ult_narrow4',
        weaponId: 'cube_volley',
        name: 'Focused Quartet',
        tagline: '4 heavy cubes · Tight 14° cone · +45% dmg',
        description: 'Packs 4 high-velocity reinforced cubes into a narrow lethal cone.',
        tags: ['4 cubes', '14° cone', '+45% damage'],
      },
      {
        id: 'cube_ult_twin_burst',
        weaponId: 'cube_volley',
        name: 'Twin Volley',
        tagline: '2 rapid staggered salvos per trigger',
        description: 'Doubles every trigger into two lightning-fast successive cube arcs.',
        tags: ['2× Salvos', 'Rapid burst', 'High pressure'],
      },
      {
        id: 'cube_ult_gatling',
        weaponId: 'cube_volley',
        name: 'Cubic Barrage',
        tagline: 'Rapid fire cadence (0.54× CD) · Continuous fans',
        description: 'Overclocks firing rate to pour relentless streams of 3-cube fans.',
        tags: ['0.54× CD', 'Non-stop', 'Suppression'],
      },
      {
        id: 'cube_ult_ricochet',
        weaponId: 'cube_volley',
        name: 'Ricochet Cubes',
        tagline: '2 clean rebounds to nearby foes on impact',
        description: 'Instead of passing through, cubes cleanly deflect twice toward adjacent targets.',
        tags: ['2 bounces', 'Zero pierce', 'Smart deflect'],
      },
      {
        id: 'cube_ult_nova_ring',
        weaponId: 'cube_volley',
        name: 'Omni-Cubic Crown',
        tagline: '8-cube 360° ring + 3 aimed vanguard cubes',
        description: 'Simultaneously fires an 8-cube radial crown and a 3-cube forward spearhead.',
        tags: ['360° 8-ring', '+3 aimed', '11 cubes'],
      },
    ],
  },
};

export const WEAPON_VARIANTS_MAP: Record<WeaponVariantId, WeaponVariantDef> = (() => {
  const map = {} as Record<WeaponVariantId, WeaponVariantDef>;
  for (const w of WEAPON_ORDER) {
    const vars = WEAPON_DEFS[w].variants;
    if (!vars) continue;
    for (const v of vars) {
      map[v.id] = v;
    }
  }
  return map;
})();

export const ULTIMATE_VARIANTS_MAP: Record<UltimateVariantId, UltimateVariantDef> = (() => {
  const map = {} as Record<UltimateVariantId, UltimateVariantDef>;
  for (const w of WEAPON_ORDER) {
    for (const u of WEAPON_DEFS[w].ultimates) {
      map[u.id] = u;
    }
  }
  return map;
})();

export function getUltimatesForWeapon(
  weaponId: WeaponId,
  variantId?: WeaponVariantId
): UltimateVariantDef[] {
  const def = WEAPON_DEFS[weaponId];
  if (variantId && def.variants) {
    const vDef = def.variants.find((v) => v.id === variantId);
    if (vDef) {
      return vDef.ultimateIds
        .map((uid) => ULTIMATE_VARIANTS_MAP[uid])
        .filter((u): u is UltimateVariantDef => Boolean(u));
    }
  }
  return def.ultimates;
}

export function isCrossBranchUltimate(
  weaponId: WeaponId,
  ultimateId: UltimateVariantId
): boolean {
  const vars = WEAPON_DEFS[weaponId].variants;
  if (!vars || vars.length < 2) return false;
  let parentCount = 0;
  for (let i = 0; i < vars.length; i++) {
    if (vars[i].ultimateIds.includes(ultimateId)) parentCount++;
  }
  return parentCount > 1;
}

export { getWeaponBaseText, getWeaponUltimateText, getWeaponVariantText } from './weaponLocalization';

export const PASSIVE_DEFS: Record<PassiveId, PassiveDefinition> = {
  passive_damage: {
    id: 'passive_damage',
    category: 'passive',
    rarity: 'common',
    shortName: 'Force',
    title: 'Toutes vos armes : +19% dégâts / niveau',
    description: 'Augmente globalement les dégâts de toutes vos armes actives (+19% par rang).',
    maxRank: 10,
  },
  passive_reload: {
    id: 'passive_reload',
    category: 'passive',
    rarity: 'common',
    shortName: 'Cadence',
    title: 'Toutes vos armes : +15% cadence / niveau',
    description: 'Fait attaquer et recharger toutes vos armes plus rapidement (+15% par rang).',
    maxRank: 8,
  },
  passive_area: {
    id: 'passive_area',
    category: 'passive',
    rarity: 'common',
    shortName: 'Amplitude',
    title: 'Toutes vos armes : +8,5% taille & portée / niveau',
    description: 'Agrandit les rayons, projectiles, zones, orbites et explosions de toutes vos armes (+8,5% par rang).',
    maxRank: 7,
  },
  passive_hull: {
    id: 'passive_hull',
    category: 'passive',
    rarity: 'common',
    shortName: 'Coque',
    title: 'Joueur : +90 PV max & +0.35 PV/s',
    description: 'Renforce uniquement le Tesseract du joueur : +90 PV max et +0.35 PV/s de régénération.',
    maxRank: 9,
  },
  passive_crit: {
    id: 'passive_crit',
    category: 'passive',
    rarity: 'rare',
    shortName: 'Précision',
    title: 'Toutes vos armes : +13% critique (×2.2 + éclair rouge)',
    description: 'Toutes vos armes déclenchent un éclair rouge critique ×2.2 dégâts (+13% par rang).',
    maxRank: 8,
  },
  passive_vampirism: {
    id: 'passive_vampirism',
    category: 'passive',
    rarity: 'rare',
    shortName: 'Siphon',
    title: 'Joueur : +5 PV au kill (max 100 PV/s) & +12% aimant',
    description: 'Restaure +5 PV au joueur sur les séries d’éliminations (plafonné à 100 PV/s max) et attire les particules de +12% plus loin par rang.',
    maxRank: 5,
  },
  passive_echo: {
    id: 'passive_echo',
    category: 'passive',
    rarity: 'epic',
    shortName: 'Écho',
    title: 'Toutes vos armes : +15% double attaque fantôme',
    description: 'Chance que chacune de vos armes rejoue instantanément son attaque en écho (+15% par rang, cap 75%).',
    maxRank: 6,
  },
  passive_thorns: {
    id: 'passive_thorns',
    category: 'passive',
    rarity: 'rare',
    shortName: 'Bouclier',
    title: 'Bloque 1 coup + onde de recul renforcée',
    description: 'Bouclier rechargeable qui annule un coup et repousse violemment les ennemis.',
    maxRank: 4,
  },
  passive_reactive_armor: {
    id: 'passive_reactive_armor',
    category: 'passive',
    rarity: 'epic',
    shortName: 'Blindage',
    title: '-25% dégâts subis / niveau',
    description: 'Réduit les dégâts reçus de 25% par rang (cap -75%) avec une onde de repousse.',
    maxRank: 3,
  },
  passive_extension: {
    id: 'passive_extension',
    category: 'passive',
    rarity: 'rare',
    shortName: 'Extension',
    title: 'Multiplie la vie du joueur par 1.15× / niveau',
    description: 'Amplifie la masse volumique du Tesseract, multipliant vos PV max par 1.15× par rang et restaurant 50% du gain.',
    maxRank: 3,
  },
  passive_spectral_void: {
    id: 'passive_spectral_void',
    category: 'passive',
    rarity: 'rare',
    shortName: 'Vide Spectral',
    title: '+5% vitesse de déplacement / niveau',
    description: 'Alourdit le vide pour faire glisser et accélérer le Tesseract (+5% de vitesse par rang).',
    maxRank: 8,
  },
  passive_renaissance: {
    id: 'passive_renaissance',
    category: 'passive',
    rarity: 'mythic',
    shortName: 'Renaissance',
    title: '+5% chance de revivre à 50% PV avec explosion (∞)',
    description: 'Le passif le plus rare. Donne 5% de chance par rang, sans limite d’utilisations (∞), de ressusciter à 50% de vos PV dans une onde d’explosion cataclysmique.',
    maxRank: 10,
  },
  passive_dimensional_dodge: {
    id: 'passive_dimensional_dodge',
    category: 'passive',
    rarity: 'mythic',
    shortName: 'Esquive 4D',
    title: '5% chance au hit de déclencher le Décalage 4D',
    description: '5 % par rang. Accélère le temps en ×2 pendant 1 s (+0,3 s par rang, 2,5 s max) avec vitesse ×2 et effet Zap 1000 ms sans coupure en multi. Marque l’attaquant.',
    maxRank: 6,
  },
  passive_warp_acceleration: {
    id: 'passive_warp_acceleration',
    category: 'passive',
    rarity: 'epic',
    shortName: 'Warp',
    title: '+8 % de cadence par rang au démarrage',
    description: 'Enchaîne les relances de mouvement : au-dessus de 5 unités/s, tes armes se rechargent plus vite pendant 2 s (+8 % de cadence par rang). Passe sous 3 unités/s pour réarmer l’effet.',
    maxRank: 5,
  },
  passive_gravitational_anchor: {
    id: 'passive_gravitational_anchor',
    category: 'passive',
    rarity: 'epic',
    shortName: 'Ancre',
    title: 'Repousse et freine les ennemis proches (+15%/rang)',
    description: 'Émet une barrière de répulsion gravitationnelle dans un rayon de 6 m repoussant et ralentissant les ennemis non-boss (+15% par rang).',
    maxRank: 4,
  },
};

export const ENEMY_MODIFIER_ORDER: EnemyModifierId[] = [
  'aegis',
  'big',
  'phase',
  'volatile',
  'glitch',
  'siphon',
  'miniboss',
  'nemesis',
];

export const ENEMY_MODIFIER_META: Record<
  EnemyModifierId,
  { label: string; badgeHex: string; frequencyLabel: string; description: string }
> = {
  glitch: {
    label: 'Glitch',
    badgeHex: '#18181B',
    frequencyLabel: '~1 / 110',
    description: 'B&W shear slices · Telegraphed spatial shear dash (safe distance) · HP ×4.2',
  },
  big: {
    label: 'Colossal',
    badgeHex: '#F59E0B',
    frequencyLabel: '~1 / 75',
    description:
      'Scale ×2.6 · HP ×5.6 · Heavy stomp shockwave · Giant Aura fortifies nearby allies · Knockback immune',
  },
  phase: {
    label: 'Phasic',
    badgeHex: '#8B5CF6',
    frequencyLabel: '1 / 160',
    description: 'Speed +42% · Rhythmic lateral phase-dash · Phase Aura hastens nearby allies (+28%)',
  },
  aegis: {
    label: 'Armored',
    badgeHex: '#3F3F46',
    frequencyLabel: '~1 / 42',
    description: '4 obsidian armor tiers (×2 to ×5 HP + 12%–30% armor mitigation, shatters on death)',
  },
  volatile: {
    label: 'Volatile',
    badgeHex: '#EF4444',
    frequencyLabel: '~1 / 65',
    description: 'Telegraphed 0.45s post-death thermal fuse detonation punishing melee camping',
  },
  siphon: {
    label: 'Siphon Prism',
    badgeHex: '#06B6D4',
    frequencyLabel: '1 / 220',
    description: 'Telegraphed periodic gravity pull pulse & electrostatic shock ring',
  },
  miniboss: {
    label: 'Mini-Boss',
    badgeHex: '#D97706',
    frequencyLabel: '1 / 380 (1/100 Boss)',
    description:
      'Tactical squad commander · War Aura buffs 3–6 escorts · Scaled projectiles · No HP bar · Rich XP burst',
  },
  nemesis: {
    label: 'Voracious Nemesis',
    badgeHex: '#E11D48',
    frequencyLabel: '1 / 850',
    description: 'Apex hunter · Telegraphed directional beam, corruption aura, escort & major XP bounty',
  },
};

export interface RelicPowerCatalogEntry {
  type: RelicBonusType;
  label: string;
  colorName: string;
  colorHex: string;
  rarityLabel: string;
  durationLabel: string;
  description: string;
}

export const RELIC_POWER_CATALOG: RelicPowerCatalogEntry[] = [
  {
    type: 'nova',
    label: 'Fracture Nova',
    colorName: 'White Tesseract',
    colorHex: '#F4F4F5',
    rarityLabel: 'Common',
    durationLabel: 'Instant',
    description: 'Unleashes a massive 45 m 4D shockwave that cuts every enemy inside to 50% HP.',
  },
  {
    type: 'magnet',
    label: 'Total Attractor',
    colorName: 'Red Tesseract',
    colorHex: '#EF4444',
    rarityLabel: 'Common',
    durationLabel: 'Instant',
    description: 'Instantly vacuums every dark liquid shard within a 36 m radius.',
  },
  {
    type: 'heal',
    label: 'Structural Restoration',
    colorName: 'Green Tesseract',
    colorHex: '#22C55E',
    rarityLabel: 'Common',
    durationLabel: 'Instant',
    description: 'Restores 25% of your max HP and repels encroaching polyhedra.',
  },
  {
    type: 'frenzy',
    label: 'Cadence Overload',
    colorName: 'Yellow Tesseract',
    colorHex: '#EAB308',
    rarityLabel: 'Rare',
    durationLabel: '6 seconds',
    description: 'Multiplies fire rate and reload speed across your entire arsenal by ×3.',
  },
  {
    type: 'chronos',
    label: 'Chronos Dilation',
    colorName: 'Cyan Tesseract',
    colorHex: '#06B6D4',
    rarityLabel: 'Uncommon',
    durationLabel: '7 seconds',
    description: 'Slows all enemies, lasers, and hostile projectiles by 80% across the arena.',
  },
  {
    type: 'mirror_clone',
    label: '4D Mirror Clone',
    colorName: 'Violet Tesseract',
    colorHex: '#A855F7',
    rarityLabel: 'Uncommon',
    durationLabel: '12 seconds',
    description:
      'Materializes your translucent double to patrol around you and replicate all weapons and ultimates at 50% power.',
  },
  {
    type: 'singularity',
    label: 'Singularity Monolith',
    colorName: 'Obsidian-Magenta Tesseract',
    colorHex: '#EC4899',
    rarityLabel: 'Uncommon',
    durationLabel: '4.5 seconds',
    description:
      'Deploys an obsidian 4D collapse monolith that pulls and clusters nearby enemies into a single focal point while crushing them continuously.',
  },
  {
    type: 'aegis_shield',
    label: 'Aegis Bastion',
    colorName: 'Cobalt-White Tesseract',
    colorHex: '#2563EB',
    rarityLabel: 'Uncommon',
    durationLabel: '5.5 seconds',
    description:
      'Surrounds you with a 4D architectural cobalt-and-white bastion granting invincibility, repelling contacting enemies and neutralizing hostile projectiles.',
  },
  {
    type: 'colossus',
    label: 'Colossus Expansion',
    colorName: 'Orange Tesseract',
    colorHex: '#F97316',
    rarityLabel: 'Uncommon',
    durationLabel: '10 seconds',
    description:
      'Expands every weapon, projectile, slash, beam, and area of effect across your arsenal by +50% size.',
  },
];

export const ARENA_ORDER: SpawnArenaId[] = [
  'base',
  'fog_desert',
  'abyss',
  'colossal_island',
  'columns_zone',
  'hourglass_sanctum',
];

export const ARENA_LABELS: Record<SpawnArenaId, string> = {
  base: 'Cube Realm',
  fog_desert: 'Tetrahedron City',
  abyss: 'Torus Arena',
  colossal_island: 'Octahedron Citadel',
  columns_zone: 'The Pylons',
  hourglass_sanctum: 'Time Guardians',
};

export const ARENA_BOSSES: Record<SpawnArenaId, BossKind[]> = {
  base: ['boss_architect', 'boss_seraph', 'boss_leviathan'],
  fog_desert: ['boss_mirage', 'boss_dunespire', 'boss_sirocco'],
  abyss: ['boss_eclipse', 'boss_abyssal_bell', 'boss_null_hydra'],
  colossal_island: ['boss_bridgebreaker', 'boss_maelstrom', 'boss_sovereign'],
  columns_zone: ['boss_caryatid', 'boss_keystone', 'boss_architrave'],
  hourglass_sanctum: ['boss_chronos_sovereign', 'boss_paradox_astrolabe'],
};

export const BOSS_ORDER: BossKind[] = [
  ...ARENA_BOSSES.base,
  ...ARENA_BOSSES.fog_desert,
  ...ARENA_BOSSES.abyss,
  ...ARENA_BOSSES.colossal_island,
  ...ARENA_BOSSES.columns_zone,
  ...ARENA_BOSSES.hourglass_sanctum,
];

export const BOSS_ARENA_MAP: Record<BossKind, SpawnArenaId> = {
  boss_architect: 'base',
  boss_seraph: 'base',
  boss_leviathan: 'base',
  boss_mirage: 'fog_desert',
  boss_dunespire: 'fog_desert',
  boss_sirocco: 'fog_desert',
  boss_caryatid: 'columns_zone',
  boss_keystone: 'columns_zone',
  boss_architrave: 'columns_zone',
  boss_eclipse: 'abyss',
  boss_abyssal_bell: 'abyss',
  boss_null_hydra: 'abyss',
  boss_bridgebreaker: 'colossal_island',
  boss_maelstrom: 'colossal_island',
  boss_sovereign: 'colossal_island',
  boss_chronos_sovereign: 'hourglass_sanctum',
  boss_paradox_astrolabe: 'hourglass_sanctum',
};

export const BOSS_DISPLAY_NAMES: Record<BossKind, string> = {
  boss_architect: 'Cubic Architect',
  boss_seraph: 'Cuboctahedral Seraph',
  boss_leviathan: 'Cube Fortress Leviathan',
  boss_mirage: 'Mirage Tetrahedron',
  boss_dunespire: 'Inverted Tetrahedron',
  boss_sirocco: 'Sirocco Tri-Pyramid',
  boss_caryatid: 'Quad-Pylon Sanctuary',
  boss_keystone: 'Keystone Pylon Arch',
  boss_architrave: 'Hypostyle Pylon Lattice',
  boss_eclipse: 'Eclipse Corona Torus',
  boss_abyssal_bell: 'Gyro-Torus Resonator',
  boss_null_hydra: 'Tri-Torus Hydra',
  boss_bridgebreaker: 'Winged Octa-Colossus',
  boss_maelstrom: 'Stellated Octa-Vortex',
  boss_sovereign: 'Hyper-Octa Sovereign',
  boss_chronos_sovereign: 'Hourglass Sovereign',
  boss_paradox_astrolabe: 'Paradox Astrolabe',
};

export function isBossKind(kind: EnemyKind): kind is BossKind {
  return kind in BOSS_ARENA_MAP;
}

export const ENEMY_CATALOG: Record<EnemyKind, { description: string; trait: string; arenaId?: SpawnArenaId }> = {
  tetra_dart: {
    description: 'Tetrahedral Dart',
    trait: 'Converges rapidly in tight polyhedral swarms.',
  },
  cube_scout: {
    description: 'Cubic Scout',
    trait: 'Agile mini-cube swarming flanks in crisp orthogonal packs.',
  },
  torus_disc: {
    description: 'Annular Skimmer',
    trait: 'Low-profile sliding torus carving rapid curved approaches.',
  },
  octa_drone: {
    description: 'Octahedral Drone',
    trait: 'Advances steadily in disciplined geometric formation.',
  },
  pylon_spark: {
    description: 'Pylon Shard',
    trait: 'High-speed monolithic splinter surging from pylon battlements.',
  },
  cube_heavy: {
    description: 'Hexahedral Heavy',
    trait: 'Fractures into 2 swift Cubic Scouts upon destruction.',
  },
  cube_artillery: {
    description: 'Elite · Cubic Mortar',
    trait: 'Hollowed cube lobbing chrome red-rimmed mortar cubes onto early ground warning zones around you.',
    arenaId: 'base',
  },
  cube_fort: {
    description: 'Elite · The Fort',
    trait: 'Fortified cube producer that locks in place to assemble a 3–5 scout pack for a rapid coordinated charge.',
    arenaId: 'base',
  },
  tetra_archer: {
    description: 'Elite · Hollow Tetrahedron',
    trait: 'Pre-aims a 2 s crimson laser sightline before firing fast curving arrows that never U-turn.',
    arenaId: 'fog_desert',
  },
  tetra_laser: {
    description: 'Elite · Laser Tetrahedron',
    trait: 'Twin stacked pyramids suspending an electric core; locks a pointer before firing a razor crimson beam.',
    arenaId: 'fog_desert',
  },
  prism_turret: {
    description: 'Triangular Prism Turret',
    trait: 'Cycles through 5 telegraphed long-range laser firing patterns.',
  },
  orb_caster: {
    description: 'Geodesic Caster',
    trait: 'Holds range and fires dodgeable 3D crimson energy spheres.',
  },
  spike_star: {
    description: 'Stellated Polyhedron',
    trait: 'Pauses briefly to telegraph before lunging in a straight vector.',
  },
  dodeca_guard: {
    description: 'Dodecahedral Sentinel',
    trait: 'Absorbs heavy impacts to clear a path for trailing swarms.',
  },
  torus_weaver: {
    description: 'Toroidal Weaver',
    trait: 'Orbits at mid-range, charges a core orb for 1 s, then hurls it at you.',
  },
  torus_sentinel: {
    description: 'Elite · Gyroscopic Torus',
    trait: 'Double interlocking rings pulsing annular shocks and radial volleys.',
    arenaId: 'abyss',
  },
  torus_healer: {
    description: 'Elite · Triple-Ring Healer',
    trait: 'Spins 3 concentric rings to release 2–4 aurora pulses restoring +10% max HP to all enemies (including Bosses) within 10 m.',
    arenaId: 'abyss',
  },
  chrono_sentinel: {
    description: 'Chronos Hourglass',
    trait: 'Armored sentinel unleashing telegraphed seismic shocks and radial volleys.',
  },
  octa_prism: {
    description: 'Elite · Twin Octa-Prism',
    trait: 'Crystalline twin-pyramid firing tri-rail prism bursts and orb fans.',
    arenaId: 'colossal_island',
  },
  octa_summoner: {
    description: 'Elite · Octahedron Summoner',
    trait: 'Generates 4 swift mini-octahedra every 3 s at the cost of 10% of its max HP per wave.',
    arenaId: 'colossal_island',
  },
  octa_shielder: {
    description: 'Elite · Forcefield Octahedron',
    trait: 'Projects a diamond-faceted barrier absorbing 100% of damage inside it and ricocheting projectiles until shattered.',
    arenaId: 'colossal_island',
  },
  obelisk_colossus: {
    description: 'Monolithic Obelisk',
    trait: 'Imposing geometric mass exerting relentless melee pressure.',
  },
  pylon_warden: {
    description: 'Elite · Pylon Warden',
    trait: 'Monolithic obelisk firing sniper lasers and parabolic barrage blocks.',
    arenaId: 'columns_zone',
  },
  pylon_tesla: {
    description: 'Elite · Tesla Pylon',
    trait: 'Advances with a 5 m geometric electric zone that continuously lashes intruders with lightning arcs.',
    arenaId: 'columns_zone',
  },
  pylon_amplifier: {
    description: 'Elite · Amplifier Pylon',
    trait: 'Slow ranged pylon pulsing every 1 s in 5 m to grant stackable +10% HP, speed, and damage to non-boss allies.',
    arenaId: 'columns_zone',
  },
  boss_architect: {
    description: 'Colossus · Cubic Architect',
    trait: 'Nested cube citadel unleashing cubic mortar salvos, cross-grid cleaves, and jump slams.',
    arenaId: 'base',
  },
  boss_seraph: {
    description: 'Colossus · Cuboctahedral Seraph',
    trait: 'Gyroscopic square-frame astrolabe firing parabolic cube-slabs, sweeping beams, and orb spirals.',
    arenaId: 'base',
  },
  boss_leviathan: {
    description: 'Colossus · Cube Fortress Leviathan',
    trait: 'Stepped cube fortress unleashing triple seismic waves, parabolic cube barrages, and heavy escorts.',
    arenaId: 'base',
  },
  boss_mirage: {
    description: 'Colossus · Mirage Tetrahedron',
    trait: 'Opposed twin pyramids that mist-blink, project rushing tetra-decoys, and fire curving arrows.',
    arenaId: 'fog_desert',
  },
  boss_dunespire: {
    description: 'Colossus · Inverted Tetrahedron',
    trait: 'Rotating hourglass tetrahedra summoning pulling sand wells, spike rings, and homing arrows.',
    arenaId: 'fog_desert',
  },
  boss_sirocco: {
    description: 'Colossus · Sirocco Tri-Pyramid',
    trait: 'Tri-blade pyramid rotors sweeping wind corridors and tangential curving arrow spirals.',
    arenaId: 'fog_desert',
  },
  boss_caryatid: {
    description: 'Colossus · Quad-Pylon Sanctuary',
    trait: 'Four-pylon temple raising temporary stone pillars and firing ricochet laser corridors.',
    arenaId: 'columns_zone',
  },
  boss_keystone: {
    description: 'Colossus · Keystone Pylon Arch',
    trait: 'Twin-pylon arch swinging linear cleave corridors and invulnerable ground slams.',
    arenaId: 'columns_zone',
  },
  boss_architrave: {
    description: 'Colossus · Hypostyle Pylon Lattice',
    trait: 'Suspended monumental lintel projecting closing laser-grid cages and parabolic pylon lobs.',
    arenaId: 'columns_zone',
  },
  boss_eclipse: {
    description: 'Colossus · Eclipse Corona Torus',
    trait: 'Obsidian core encircled by triple glowing torus rings pulsing donut shocks and homing void orbs.',
    arenaId: 'abyss',
  },
  boss_abyssal_bell: {
    description: 'Colossus · Gyro-Torus Resonator',
    trait: 'Concentric toroid bell resonating alternating inner-blast and outer-torus sonar rings.',
    arenaId: 'abyss',
  },
  boss_null_hydra: {
    description: 'Colossus · Tri-Torus Hydra',
    trait: 'Three orbiting gyro-torus heads sweeping an accelerating triangle of void laser beams.',
    arenaId: 'abyss',
  },
  boss_bridgebreaker: {
    description: 'Colossus · Winged Octa-Colossus',
    trait: 'Crystalline twin-pyramid hull unleashing rolling bridge shock walls and twin flank volleys.',
    arenaId: 'colossal_island',
  },
  boss_maelstrom: {
    description: 'Colossus · Stellated Octa-Vortex',
    trait: 'Interpenetrating octahedral diamonds alternating gravitational tides with prism needle spirals.',
    arenaId: 'colossal_island',
  },
  boss_sovereign: {
    description: 'Colossus · Hyper-Octa Sovereign',
    trait: 'Apex 4D hyper-octahedron cycling Prism Star rays, Orbital Siege rings, and Convergence Slams.',
    arenaId: 'colossal_island',
  },
  chrono_warden: {
    description: 'Time Guardian · Rewind Hourglass',
    trait: 'Rewind (1–5 charges): below 50% HP, teleports 10 m backward with a time-glitch and restores +25% max HP.',
    arenaId: 'hourglass_sanctum',
  },
  chrono_sniper: {
    description: 'Time Guardian · Stasis Hourglass',
    trait: 'Engages within 7 m firing a rapid stasis beam every 0.3s: stacking -1% fire rate, speed & stats (clears in 1s on death).',
    arenaId: 'hourglass_sanctum',
  },
  chrono_lancer: {
    description: 'Time Guardian · Temporal Dash',
    trait: 'Temporal Dash (1–5 charges): beyond 15 m, bursts 10 m forward in 0.5s leaving a gilded chronal trail.',
    arenaId: 'hourglass_sanctum',
  },
  chrono_phantom: {
    description: 'Time Guardian · Phase Shift',
    trait: 'Phase Dodge: 33% chance on imminent hit or projectile to sidestep 5 m in 0.5s with full invulnerability.',
    arenaId: 'hourglass_sanctum',
  },
  chrono_dialist: {
    description: 'Time Guardian · Dilation Astrolabe',
    trait: 'Dilation Bubble: casts a 4s geometric clock dial slowing the player (-30%) while accelerating Guardians (+30%).',
    arenaId: 'hourglass_sanctum',
  },
  chrono_echo: {
    description: 'Time Guardian · Past Echo',
    trait: 'Past Echo: manifests a spectral silhouette replaying exact movement and its last attack with a 2s delay.',
    arenaId: 'hourglass_sanctum',
  },
  chrono_summoner: {
    description: 'Time Guardian · Temporal Summoner',
    trait: 'Conjures packs of fast, fragile mini-hourglasses every 4.2s that rush and slow the player on contact.',
    arenaId: 'hourglass_sanctum',
  },
  chrono_mini: {
    description: 'Time Guardian · Mini-Hourglass',
    trait: 'Fast, fragile summoned hourglass that slows player movement (-32% for 1.4s) on contact.',
    arenaId: 'hourglass_sanctum',
  },
  boss_chronos_sovereign: {
    description: 'Colossus · Hourglass Sovereign',
    trait: 'Royal gilded hourglass combining Rewind charges, giant Dilation Dials, and sweeping temporal cross-lasers.',
    arenaId: 'hourglass_sanctum',
  },
  boss_paradox_astrolabe: {
    description: 'Colossus · Paradox Astrolabe',
    trait: 'Triple-gimbal celestial astrolabe pairing a 2s Past Echo clone with Temporal Dashes and stasis barrages.',
    arenaId: 'hourglass_sanctum',
  },
};

export const CLAY_BIOMES: ClayBiome[] = [
  {
    id: 'alabaster_slab',
    description: 'Alabaster chalk & obsidian slabs',
    floorHex: 0xdedede,
    gridHex: 0x9c9ea4,
    fogHex: 0xd9d9db,
    pillarHex: 0x8a8d95,
    accentHex: 0x18181b,
    uiAccent: '#18181B',
    floorStyle: 'grid_slabs',
    propStyle: 'stepped_plinths',
  },
  {
    id: 'concrete_plinth',
    description: 'Brutalist concrete & machined brass',
    floorHex: 0xd0d3d8,
    gridHex: 0x898d96,
    fogHex: 0xccd0d6,
    pillarHex: 0x6f737d,
    accentHex: 0xb45309,
    uiAccent: '#B45309',
    floorStyle: 'circuit_matrix',
    propStyle: 'monolith_spires',
  },
  {
    id: 'travertine_court',
    description: 'Amber hexagonal tessellation',
    floorHex: 0xe3e1dc,
    gridHex: 0x9b9891,
    fogHex: 0xdedcd7,
    pillarHex: 0x7c7972,
    accentHex: 0xd97706,
    uiAccent: '#B45309',
    floorStyle: 'hex_mosaic',
    propStyle: 'broken_arches',
  },
  {
    id: 'chalk_monolith',
    description: 'Graphite & ivory strata',
    floorHex: 0xc5c8cf,
    gridHex: 0x787b85,
    fogHex: 0xc2c5cc,
    pillarHex: 0x565963,
    accentHex: 0x3f3f46,
    uiAccent: '#27272A',
    floorStyle: 'strata_plates',
    propStyle: 'crystal_clusters',
  },
  {
    id: 'obsidian_mirror',
    description: 'Crimson slate concentric rings',
    floorHex: 0xd3d1d4,
    gridHex: 0x85818a,
    fogHex: 0xcfcdcf,
    pillarHex: 0x625e68,
    accentHex: 0xbe123c,
    uiAccent: '#BE123C',
    floorStyle: 'concentric_rings',
    propStyle: 'monolith_spires',
  },
];

export const ARENA_MODIFIERS: ArenaModifier[] = [
  {
    id: 'mod_reach',
    description: '+18% area and beam radius',
    damageMult: 1.0,
    reloadMult: 1.04,
    areaMult: 1.18,
    speedMult: 1.0,
    magnetMult: 1.1,
  },
  {
    id: 'mod_tempo',
    description: '+15% fire cadence and +8% mobility',
    damageMult: 1.0,
    reloadMult: 1.15,
    areaMult: 1.0,
    speedMult: 1.08,
    magnetMult: 1.0,
  },
  {
    id: 'mod_force',
    description: '+16% raw damage and +25% attractor pull',
    damageMult: 1.16,
    reloadMult: 1.0,
    areaMult: 1.05,
    speedMult: 1.0,
    magnetMult: 1.25,
  },
  {
    id: 'mod_balance',
    description: '+10% damage, +10% cadence, and +10% radius',
    damageMult: 1.1,
    reloadMult: 1.1,
    areaMult: 1.1,
    speedMult: 1.04,
    magnetMult: 1.15,
  },
];

const DIMENSION_WORDS = [
  'INFINITY',
  'EUCLID',
  'TESSELLATION',
  'PARALLAX',
  'HYPERCUBE',
  'GEODESIC',
  'MANIFOLD',
  'TORUS',
  'SYMMETRY',
  'VERTEX',
  'POLYHEDRON',
  'PRISM',
  'OCTAHEDRON',
  'DODECAHEDRON',
  'ICOSAHEDRON',
  'VORONOI',
  'FRACTAL',
  'SIMPLEX',
  'TESSERACT',
  'AXIOM',
  'LATTICE',
  'ASYMPTOTE',
  'MONOLITH',
  'SINGULARITY',
  'TENSOR',
  'QUATERNION',
  'EIGENVALUE',
  'HYPERPLANE',
] as const;

const DIMENSION_EPITHETS = [
  'of Swarms',
  'of the Shattered Prism',
  'Beyond the Horizon',
  'of Monoliths',
  'of the 4D Echo',
  'of Gray Blades',
  'of the Geodesic Curve',
  'of the Living Void',
] as const;

const BOSS_TITLES = [
  'Icosahedral Warden',
  'Sovereign of Edges',
  'Polyhedral Colossus',
  'Obsidian Matrix',
  'Sentinel of the Plane',
  'Fractured Leviathan',
] as const;

const FLOOR_STYLES: DimensionFloorStyle[] = [
  'grid_slabs',
  'hex_mosaic',
  'circuit_matrix',
  'strata_plates',
  'concentric_rings',
];

const PROP_STYLES: DimensionPropStyle[] = [
  'stepped_plinths',
  'monolith_spires',
  'broken_arches',
  'crystal_clusters',
];

const DIMENSION_ARCHETYPES: Array<{
  label: string;
  enemies: EnemyKind[];
}> = [
  { label: 'Tetrahedral Swarms', enemies: ['tetra_dart', 'octa_drone', 'spike_star'] },
  { label: 'Prisms & Casters', enemies: ['prism_turret', 'orb_caster', 'torus_weaver'] },
  { label: 'Fission Hexahedra', enemies: ['cube_heavy', 'tetra_dart', 'dodeca_guard'] },
  { label: 'Armored Phalanxes', enemies: ['dodeca_guard', 'chrono_sentinel', 'obelisk_colossus'] },
  { label: 'Gyroscopes & Monoliths', enemies: ['torus_weaver', 'chrono_sentinel', 'prism_turret'] },
];

export function hashDimensionWord(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createRng(word: string): () => number {
  let a = hashDimensionWord(word) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateDimensionWord(): string {
  const w = DIMENSION_WORDS[Math.floor(Math.random() * DIMENSION_WORDS.length)];
  const num = Math.floor(10 + Math.random() * 989);
  return `${w}-${num}`;
}

export interface MissionTierThreat {
  tier: number;
  hpMult: number;
  dmgMult: number;
  eliteBonus: number;
  speedMult: number;
}

export function computeMissionTierThreat(missionTier?: number): MissionTierThreat {
  const tier = Math.max(1, Math.min(30, Math.round(missionTier ?? 1)));
  const delta = tier - 1;
  return {
    tier,
    hpMult: 1 + delta * 0.095,
    dmgMult: 1 + delta * 0.052,
    eliteBonus: Math.min(0.32, delta * 0.013),
    speedMult: 1 + Math.min(0.2, delta * 0.007),
  };
}

export function buildRunConfig(
  rawWord: string,
  forcedWeapon?: WeaponId,
  regimeOverride: DimensionRegime = 'auto',
  meritBonuses?: RunConfig['meritBonuses'],
  custom?: {
    arenaId?: SpawnArenaId;
    tesseractColorId?: TesseractColorId;
    tesseractMaterialId?: TesseractMaterialId;
    energyColorId?: EnergyColorId;
    enchantEnabled?: boolean;
    enchantColorId?: EnchantmentColorId;
    missionTier?: number;
  }
): RunConfig {
  const dimensionWord = rawWord.trim().toUpperCase().slice(0, 24) || 'INFINITY';
  const wordLength = dimensionWord.length;
  const rng = createRng(dimensionWord);

  const arenaId: SpawnArenaId = custom?.arenaId ?? 'base';
  const tesseractColorId: TesseractColorId = custom?.tesseractColorId ?? 'obsidian';
  const tesseractMaterialId: TesseractMaterialId =
    custom?.tesseractMaterialId ?? 'matte_clay';
  const energyColorId: EnergyColorId = custom?.energyColorId ?? 'prism_classic';
  const energyDef = getEnergyColorDef(energyColorId);
  const enchantEnabled = Boolean(custom?.enchantEnabled);
  const enchantColorId: EnchantmentColorId = custom?.enchantColorId ?? 'arcane_violet';
  const enchantDef = getEnchantmentColorDef(enchantColorId);

  const baseBiome = CLAY_BIOMES[Math.floor(rng() * CLAY_BIOMES.length)];
  const floorStyle = FLOOR_STYLES[Math.floor(rng() * FLOOR_STYLES.length)];
  const propStyle = PROP_STYLES[Math.floor(rng() * PROP_STYLES.length)];

  let biome: ClayBiome = {
    ...baseBiome,
    id: `${baseBiome.id}_${arenaId}_${floorStyle}_${propStyle}`,
    floorStyle,
    propStyle,
  };

  if (arenaId === 'base') {
    biome = {
      ...biome,
      description: 'Cube Realm orthogonal ashlar citadel',
      floorHex: 0xe4e5e8,
      gridHex: 0x8f94a0,
      fogHex: 0xdadce0,
      pillarHex: 0x737885,
      accentHex: 0x2563eb,
      uiAccent: '#2563EB',
      floorStyle: 'grid_slabs',
      propStyle: 'stepped_plinths',
    };
  } else if (arenaId === 'fog_desert') {
    biome = {
      ...biome,
      description: 'Tetrahedron City sandstone necropolis',
      floorHex: 0xe5dac2,
      gridHex: 0xb09b75,
      fogHex: 0xdfd1b4,
      pillarHex: 0x9c8662,
      accentHex: 0xd97706,
      uiAccent: '#D97706',
      floorStyle: 'hex_mosaic',
      propStyle: 'monolith_spires',
    };
  } else if (arenaId === 'abyss') {
    biome = {
      ...biome,
      description: 'Torus Arena indigo ring sanctuary',
      floorHex: 0x262d42,
      gridHex: 0x52618c,
      fogHex: 0x161c2c,
      pillarHex: 0x3b4664,
      accentHex: 0x6366f1,
      uiAccent: '#6366F1',
      floorStyle: 'concentric_rings',
      propStyle: 'broken_arches',
    };
  } else if (arenaId === 'colossal_island') {
    biome = {
      ...biome,
      description: 'Octahedron Citadel prismatic void islands',
      floorHex: 0xd4dfda,
      gridHex: 0x7a8d85,
      fogHex: 0xc1d0ca,
      pillarHex: 0x566a62,
      accentHex: 0x059669,
      uiAccent: '#059669',
      floorStyle: 'hex_mosaic',
      propStyle: 'crystal_clusters',
    };
  } else if (arenaId === 'columns_zone') {
    biome = {
      ...biome,
      description: 'The Pylons monumental monolith fortress',
      floorHex: 0xcccfd6,
      gridHex: 0x7e8390,
      fogHex: 0xc3c7d0,
      pillarHex: 0x525662,
      accentHex: 0xe11d48,
      uiAccent: '#E11D48',
      floorStyle: 'strata_plates',
      propStyle: 'monolith_spires',
    };
  } else if (arenaId === 'hourglass_sanctum') {
    biome = {
      ...biome,
      description: 'The Hourglasses gilded astrolabe chronometer sanctum',
      floorHex: 0x202536,
      gridHex: 0xd4af37,
      fogHex: 0x161b29,
      pillarHex: 0x8b6f3d,
      accentHex: 0xd4af37,
      uiAccent: '#D4AF37',
      floorStyle: 'concentric_rings',
      propStyle: 'broken_arches',
    };
  }

  const modifier = ARENA_MODIFIERS[Math.floor(rng() * ARENA_MODIFIERS.length)];
  const startingWeapon = forcedWeapon ?? 'lance';

  const wordSwarmHint = /SWARM|HORDE|INFINITY|CHAOS|STORM|TESSELLATION|VORONOI|LATTICE/i.test(dimensionWord);
  const wordEliteHint = /ELITE|TITAN|COLOSSUS|MONOLITH|OBELISK|SINGULARITY|HYPERCUBE|WARDEN/i.test(dimensionWord);

  let regime: 'swarm' | 'elite' | 'chaos';
  if (regimeOverride === 'swarm' || regimeOverride === 'elite' || regimeOverride === 'chaos') {
    regime = regimeOverride;
  } else if (wordSwarmHint && !wordEliteHint) {
    regime = 'swarm';
  } else if (wordEliteHint && !wordSwarmHint) {
    regime = 'elite';
  } else if (wordLength >= 10) {
    regime = rng() < 0.62 ? 'elite' : 'swarm';
  } else {
    const roll = rng();
    regime = roll < 0.38 ? 'swarm' : roll < 0.74 ? 'elite' : 'chaos';
  }

  let difficultyLabel: string;
  let difficultyStars: number;
  let lenHpMult: number;
  let lenSpawnMult: number;
  let lenEliteBonus: number;
  let lenSpeedMult: number;
  let lenXpMult: number;

  // v03.16.000: +50% global difficulty shift without visual UI changes.
  // A 5-letter word (4-6 bucket) now matches the previous 8-letter difficulty profile.
  if (wordLength <= 1) {
    difficultyLabel = 'Very Easy';
    difficultyStars = 1;
    lenHpMult = 0.88;
    lenSpawnMult = 0.90;
    lenEliteBonus = -0.04;
    lenSpeedMult = 0.90;
    lenXpMult = 1.04;
  } else if (wordLength <= 3) {
    difficultyLabel = 'Easy';
    difficultyStars = 2;
    lenHpMult = 1.00;
    lenSpawnMult = 1.04;
    lenEliteBonus = 0.05;
    lenSpeedMult = 0.96;
    lenXpMult = 1.12;
  } else if (wordLength <= 6) {
    difficultyLabel = 'Standard';
    difficultyStars = 3;
    lenHpMult = 1.12;
    lenSpawnMult = 1.15;
    lenEliteBonus = 0.12;
    lenSpeedMult = 1.01;
    lenXpMult = 1.22;
  } else if (wordLength <= 9) {
    difficultyLabel = 'Hard';
    difficultyStars = 4;
    const t = (wordLength - 6) / 3;
    lenHpMult = 1.34 + t * 0.24;
    lenSpawnMult = 1.24 + t * 0.14;
    lenEliteBonus = 0.18 + t * 0.08;
    lenSpeedMult = 1.05 + t * 0.04;
    lenXpMult = 1.32 + t * 0.10;
  } else {
    difficultyLabel = 'Extreme · Elite';
    difficultyStars = 5;
    const extra = Math.min(8, wordLength - 10);
    lenHpMult = 1.66 + extra * 0.06;
    lenSpawnMult = 1.40 + extra * 0.03;
    lenEliteBonus = 0.28 + extra * 0.025;
    lenSpeedMult = 1.10 + extra * 0.01;
    lenXpMult = 1.48 + extra * 0.04;
  }

  const archetype = DIMENSION_ARCHETYPES[Math.floor(rng() * DIMENSION_ARCHETYPES.length)];
  const epithet = DIMENSION_EPITHETS[Math.floor(rng() * DIMENSION_EPITHETS.length)];
  const bossTitle = BOSS_TITLES[Math.floor(rng() * BOSS_TITLES.length)];

  const baseSpawn = regime === 'swarm' ? 1.65 : regime === 'elite' ? 0.85 : 1.12;
  const baseElite = regime === 'swarm' ? 0.06 : regime === 'elite' ? 0.30 : 0.15;
  const baseHp = regime === 'swarm' ? 0.78 : regime === 'elite' ? 1.05 : 0.92;

  const dimension: DimensionProfile = {
    word: dimensionWord,
    title: `Manifold ${epithet}`,
    regime,
    regimeLabel:
      regime === 'swarm'
        ? 'Massive Swarm'
        : regime === 'elite'
          ? 'Elite Anomalies'
          : 'Mixed Chaos',
    difficultyLabel,
    difficultyStars,
    wordLength,
    enemyFocusLabel: archetype.label,
    dominantEnemies: archetype.enemies,
    bossTitle,
    spawnMult: Number((baseSpawn * lenSpawnMult).toFixed(2)),
    eliteChance: Math.max(0.02, Math.min(0.78, baseElite + lenEliteBonus)),
    hpMult: Number((baseHp * lenHpMult).toFixed(2)),
    enemySpeedMult: lenSpeedMult,
    xpMult: lenXpMult,
  };

  return {
    dimensionWord,
    dimension,
    biome,
    modifier,
    startingWeapon,
    regimeOverride,
    meritBonuses,
    arenaId,
    tesseractColorId,
    tesseractMaterialId,
    energyColorId,
    energyHex: energyDef.hex,
    energyCss: energyDef.css,
    energyPalette: energyDef.palette,
    enchantEnabled,
    enchantColorId,
    enchantHex: enchantDef.hex,
    enchantCss: enchantDef.css,
    enchantRainbow: Boolean(enchantDef.isRainbow),
    enchantIsBiColor: Boolean(enchantDef.isBiColor),
    enchantSecondaryHex: enchantDef.secondaryHex,
    missionTier: custom?.missionTier,
  };
}

export function getPlayerFormDescription(tier: PlayerFormTier): string {
  switch (tier) {
    case 1:
      return 'Hollow tesseract with simple edges';
    case 2:
      return 'Hollow tesseract with orbital frame';
    case 3:
      return 'Hollow tesseract with dual 4D rotation';
    case 4:
      return 'Reinforced integral hollow tesseract';
  }
}

/**
 * 9 independent, weapon-agnostic global player synergies triggered by 2-module pairings.
 * Every core player stat has its own dedicated synergy with a single clear focus and an explicit compromise.
 */
export function evaluateSynergies(
  weaponRanks: Partial<Record<WeaponId, number>>,
  passiveRanks: Partial<Record<PassiveId, number>>
): SynergyInfo[] {
  const has = (id: PassiveId) => (passiveRanks[id] ?? 0) > 0;
  const hasW = (id: WeaponId) => (weaponRanks[id] ?? 0) > 0;

  return [
    {
      id: 'syn_offense',
      rarity: 'common',
      description: 'Offensive Resonance',
      weaponHint: 'Might + Precision',
      bonusText: '+34% global damage · -15% max HP',
      active: has('passive_damage') && has('passive_crit'),
    },
    {
      id: 'syn_overclock',
      rarity: 'epic',
      description: '4D Harmony',
      weaponHint: 'Cadence + Echo / Lance + Disc',
      bonusText: '+30% global fire rate · -12% global damage',
      active: (has('passive_reload') && has('passive_echo')) || (hasW('lance') && hasW('disc')),
    },
    {
      id: 'syn_kinetics',
      rarity: 'rare',
      description: 'Kinetic Flux',
      weaponHint: 'Cadence + Amplitude / Orbit + Trail',
      bonusText: '+30% move speed · +12% damage taken',
      active: (has('passive_reload') && has('passive_area')) || (hasW('orbit') && hasW('trail')),
    },
    {
      id: 'syn_amplitude',
      rarity: 'common',
      description: 'Spatial Dilation',
      weaponHint: 'Might + Amplitude / Pylon + Barrier',
      bonusText: '+16% area & reach · -12% move speed',
      active: (has('passive_damage') && has('passive_area')) || (hasW('pylon') && hasW('barrier_3d')),
    },
    {
      id: 'syn_precision',
      rarity: 'epic',
      description: 'Prismatic Focus',
      weaponHint: 'Precision + Echo / Minkowski + Vortex',
      bonusText: '+24% crit chance · -15% area & reach',
      active: (has('passive_crit') && has('passive_echo')) || (hasW('minkowski') && hasW('vortex')),
    },
    {
      id: 'syn_survival',
      rarity: 'common',
      description: 'Vital Bastion',
      weaponHint: 'Hull + Shield',
      bonusText: '+40% max HP · -10% move speed',
      active: has('passive_hull') && has('passive_thorns'),
    },
    {
      id: 'syn_armor',
      rarity: 'epic',
      description: 'Absolute Plating',
      weaponHint: 'Shield + Plating',
      bonusText: '-20% damage taken · -15% global fire rate',
      active: has('passive_thorns') && has('passive_reactive_armor'),
    },
    {
      id: 'syn_regen',
      rarity: 'rare',
      description: 'Vital Siphon',
      weaponHint: 'Siphon + Hull',
      bonusText: '+0.65 HP/s regen · -15% global damage',
      active: has('passive_vampirism') && has('passive_hull'),
    },
    {
      id: 'syn_magnet',
      rarity: 'rare',
      description: 'Astral Well',
      weaponHint: 'Siphon + Amplitude',
      bonusText: '+80% particle magnet · -10% max HP',
      active: has('passive_vampirism') && has('passive_area'),
    },
  ];
}

export function getSynergyLocalizedText(
  syn: SynergyInfo,
  lang: 'fr' | 'en'
): { description: string; hint: string; bonusText: string; rarityLabel: string } {
  const rarityLabel =
    syn.rarity === 'epic'
      ? lang === 'fr'
        ? 'Épique'
        : 'Epic'
      : syn.rarity === 'rare'
        ? 'Rare'
        : lang === 'fr'
          ? 'Commune'
          : 'Common';

  if (lang === 'fr') {
    switch (syn.id) {
      case 'syn_offense':
        return {
          description: 'Résonance Offensive',
          hint: 'Force + Précision',
          bonusText: '+34% dégâts globaux · -15% PV max',
          rarityLabel,
        };
      case 'syn_overclock':
        return {
          description: 'Harmonie 4D',
          hint: 'Cadence + Écho / Lance + Disque',
          bonusText: '+30% cadence globale · -12% dégâts globaux',
          rarityLabel,
        };
      case 'syn_kinetics':
        return {
          description: 'Flux Cinétique',
          hint: 'Cadence + Amplitude / Orbite + Sillage',
          bonusText: '+30% vitesse · +12% dégâts subis',
          rarityLabel,
        };
      case 'syn_amplitude':
        return {
          description: 'Dilatation Spatiale',
          hint: 'Force + Amplitude / Pylône + Barrière',
          bonusText: '+16% zone & portée · -12% vitesse',
          rarityLabel,
        };
      case 'syn_precision':
        return {
          description: 'Fureur Prismatique',
          hint: 'Précision + Écho / Minkowski + Vortex',
          bonusText: '+24% chance critique · -15% zone & portée',
          rarityLabel,
        };
      case 'syn_survival':
        return {
          description: 'Bastion Vital',
          hint: 'Coque + Bouclier',
          bonusText: '+40% PV max · -10% vitesse',
          rarityLabel,
        };
      case 'syn_armor':
        return {
          description: 'Carapace Absolue',
          hint: 'Bouclier + Blindage',
          bonusText: '-20% dégâts subis · -15% cadence globale',
          rarityLabel,
        };
      case 'syn_regen':
        return {
          description: 'Siphon Vital',
          hint: 'Siphon + Coque',
          bonusText: '+0.65 PV/s régénération · -15% dégâts globaux',
          rarityLabel,
        };
      case 'syn_magnet':
        return {
          description: 'Puits Astral',
          hint: 'Siphon + Amplitude',
          bonusText: '+80% aimant à particules · -10% PV max',
          rarityLabel,
        };
    }
  }
  return {
    description: syn.description,
    hint: syn.weaponHint,
    bonusText: syn.bonusText,
    rarityLabel,
  };
}

function fmtSec(sec: number): string {
  return `${sec.toFixed(2).replace(/\.?0+$/, '')} s`;
}

export function getNormalizedWeaponRank(id: WeaponId, rank: number): number {
  const def = WEAPON_DEFS[id];
  const maxR = Math.max(2, def.maxRank);
  // Maps [1..maxRank] cleanly to an equivalent power curve ~ [1..5.4], rewarding longer-rank apex weapons slightly more
  const t = Math.max(0, Math.min(1, (rank - 1) / (maxR - 1)));
  const apexBonus = Math.max(0, maxR - 5) * 0.24 * t;
  return 1 + t * 4 + apexBonus;
}

export const PLAYER_DAMAGE_MULTIPLIER = 1.0;
export const EARLY_NERF_DURATION_SEC = 180;
export const EARLY_NERF_START_MULTIPLIER = 0.92;

export function getPlayerDamageMultiplier(elapsedSec = 0): number {
  if (!Number.isFinite(elapsedSec) || elapsedSec <= 0) return EARLY_NERF_START_MULTIPLIER;
  if (elapsedSec >= EARLY_NERF_DURATION_SEC) return PLAYER_DAMAGE_MULTIPLIER;
  const t = elapsedSec / EARLY_NERF_DURATION_SEC;
  return EARLY_NERF_START_MULTIPLIER + (PLAYER_DAMAGE_MULTIPLIER - EARLY_NERF_START_MULTIPLIER) * t;
}
export const PRISM_HOVER_HEIGHT = 17.3;
export const PRISM_SPAWN_HEIGHT = 34.3;
export const GUILLOTINE_ATTACK_SPEED = 0.75;
export const AEGIS_START_DISTANCE = 2.15;
export const AEGIS_SWEEP_DISTANCE = 5.45;

export function mineCount(rank: number, saturation = false, cluster = false) {
  if (rank <= 0) return 0;
  return (cluster ? 5 : rank >= 5 ? 4 : rank >= 3 ? 3 : 2) + (saturation ? 1 : 0);
}

export function mineCooldown(rank: number, awakened: boolean, cluster = false) {
  return cluster ? 0.90 : awakened ? 0.90 : Math.max(0.90, 1.45 - rank * 0.12);
}

export function getVortexCooldown(rank: number, fold = false) {
  return Math.max(2.6, 5.4 - (rank - 1) * 0.65) * (fold ? 0.82 : 1);
}

export function getAegisCooldown(effectiveRank: number, awakened: boolean, variant?: UltimateVariantId): number {
  if (variant === 'scythe_whirl') return 1.45;
  if (variant === 'scythe_phantom') return 1.40;
  return awakened ? 1.55 : Math.max(1.65, 2.35 - effectiveRank * 0.15);
}

export function getPrismCooldown(rank: number, awakened: boolean, variant?: UltimateVariantId): number {
  const base = variant === 'prism_cathedral' ? 1.7 : awakened ? 1.8 : Math.max(1.85, 2.75 - (rank - 1) * 0.2);
  return base * 1.33;
}

export function getGuillotineCooldown(rank: number, awakened: boolean, variant?: UltimateVariantId): number {
  const base = variant === 'guillotine_execute'
    ? 1.12
    : variant === 'guillotine_grid'
      ? 1.02
      : awakened
        ? 1.22
        : Math.max(1.22, 1.95 - (rank - 1) * 0.2);
  return base * 1.08;
}

export function getAegisLengthScale(radius: number, length: number, extension: number): number {
  return length * 0.65 * 0.67 * Math.max(0.92, radius * 0.92) * extension;
}

export function getAbilityStatsLine(
  id: AbilityId,
  rank: number,
  lang: 'fr' | 'en' = 'en',
  liveMods?: { reloadMult?: number; damageMult?: number; areaMult?: number }
): string {
  const isFr = lang === 'fr';
  const isWeapon = id in WEAPON_DEFS;
  const wDef = isWeapon ? WEAPON_DEFS[id as WeaponId] : undefined;
  const isAwakened = wDef ? rank >= wDef.maxRank : false;
  const hasVariantTier = wDef?.variantRank ? rank >= wDef.variantRank : false;
  const effRank = isWeapon ? getNormalizedWeaponRank(id as WeaponId, rank) : rank;
  const dmgScale = liveMods?.damageMult ?? 1;
  const reloadScale = Math.max(0.25, liveMods?.reloadMult ?? 1);
  const areaScale = Math.max(0.5, liveMods?.areaMult ?? 1);
  const fmtCd = (sec: number) => fmtSec(sec / reloadScale);
  const dmg = Math.round(
    (17 + effRank * 7.5 + (hasVariantTier ? 5 : 0) + (isAwakened ? 13 : 0)) *
      PLAYER_DAMAGE_MULTIPLIER *
      dmgScale
  );

  switch (id) {
    case 'passive_extension': return 'PV / HP ×' + (1.15 ** rank).toFixed(2);
    case 'passive_spectral_void': return '+' + rank*5 + (isFr ? ' % vitesse' : '% speed');
    case 'passive_renaissance': return rank*5 + '% · ∞ · 50% HP';
    case 'passive_dimensional_dodge': return rank*5 + '% · ×2 ' + (isFr ? 'TEMPS' : 'TIME') + ' · ×2 ' + (isFr ? 'VIT' : 'SPD') + ' · ' + Number((1+Math.max(0,rank-1)*0.3).toFixed(1)) + ' s';
    case 'passive_warp_acceleration': return '+' + rank*8 + '% · 2 s';
    case 'passive_gravitational_anchor': return '+' + rank*15 + '% · 6 m';
    case 'passive_damage':
      return isFr ? `Toutes armes : +19% dégâts · Total +${rank * 19}%` : `All weapons: +19% damage · Total +${rank * 19}%`;
    case 'passive_reload':
      return isFr ? `Toutes armes : +15% cadence · Total +${rank * 15}%` : `All weapons: +15% cadence · Total +${rank * 15}%`;
    case 'passive_area':
      return isFr ? `Toutes armes : +8,5% taille/portée · Total +${(rank * 8.5).toFixed(rank % 2 ? 1 : 0)}%` : `All weapons: +8.5% radius/reach · Total +${(rank * 8.5).toFixed(rank % 2 ? 1 : 0)}%`;
    case 'passive_hull':
      return isFr
        ? 'Joueur : +90 PV max · +0.35 PV/s'
        : 'Player: +90 max HP · +0.35 HP/s';
    case 'passive_crit':
      return isFr
        ? `Toutes armes : +13% crit (×2.2) · Total ${Math.min(90, rank * 13)}%`
        : `All weapons: +13% crit (×2.2) · Total ${Math.min(90, rank * 13)}%`;
    case 'passive_vampirism': {
      const thresh = Math.max(10, 26 - rank * 3);
      return isFr
        ? `Joueur : tous les ${thresh} élim. · +5 PV (max 100/s) · +${rank * 12}% aimant`
        : `Player: every ${thresh} kills · +5 HP (max 100/s) · +${rank * 12}% magnet`;
    }
    case 'passive_echo':
      return isFr
        ? `Toutes armes : +15% écho · Total ${Math.min(75, rank * 15)}%`
        : `All weapons: +15% phantom echo · Total ${Math.min(75, rank * 15)}%`;
    case 'passive_thorns': {
      const cd = Math.max(4.0, 14.0 - rank * 2.5);
      return isFr
        ? `Bouclier réactif · Recharge ${fmtSec(cd)}`
        : `Reactive shield · Recharge ${fmtSec(cd)}`;
    }
    case 'passive_reactive_armor':
      return isFr
        ? `-25% dégâts subis · Onde de recul · Total -${Math.min(75, rank * 25)}%`
        : `-25% damage taken · Repulse wave · Total -${Math.min(75, rank * 25)}%`;
    case 'lance': {
      const count = isAwakened ? 3 : effRank >= 3 ? 2 : 1;
      const cd = isAwakened ? 0.72 : Math.max(0.78, 1.24 - effRank * 0.09);
      return isFr
        ? `DÉG ${Math.round(dmg * 1.22)} · Tirs ×${count} · ${fmtCd(cd)}`
        : `DMG ${Math.round(dmg * 1.22)} · Shots ×${count} · ${fmtCd(cd)}`;
    }
    case 'laser': {
      const beams = isAwakened ? 5 : Math.min(5, Math.max(2, Math.round(effRank * 1.05)));
      const cd = isAwakened ? 0.64 : Math.max(0.66, 1.02 - effRank * 0.07);
      return isFr
        ? `DÉG ${Math.round(dmg * 1.46)} · Rayons ×${beams} · ${fmtCd(cd)}`
        : `DMG ${Math.round(dmg * 1.46)} · Rays ×${beams} · ${fmtCd(cd)}`;
    }
    case 'orbit': {
      const count = isAwakened ? 5 : Math.min(6, Math.max(2, 1 + Math.ceil(effRank * 0.92)));
      const radiusM = ((3.95 + effRank * 0.42) * 1.12 * Math.min(2.6, areaScale)).toFixed(1);
      const speedPct = Math.round(62 * ((3.45 + effRank * 0.36) / 3.45) * reloadScale);
      return isFr
        ? `DÉG ${Math.round(dmg * 1.8)} · Sat. ×${count} · Orbite ${radiusM} m · Vit. ${speedPct}%`
        : `DMG ${Math.round(dmg * 1.8)} · Sat. ×${count} · Orbit ${radiusM} m · Spd ${speedPct}%`;
    }
    case 'familiar': {
      const count = isAwakened ? 6 : Math.min(6, Math.max(2, Math.round(effRank) + 1));
      const cd = isAwakened ? 0.44 : Math.max(0.48, 0.88 - effRank * 0.09);
      return isFr
        ? `DÉG ${Math.round(dmg * 1.08)} · Drones ×${count} · Cibles distinctes · ${fmtCd(cd)}`
        : `DMG ${Math.round(dmg * 1.08)} · Drones ×${count} · Split targets · ${fmtCd(cd)}`;
    }
    case 'disc': {
      const bounces = isAwakened ? 8 : 3 + Math.round(effRank);
      const cd = isAwakened ? 0.92 : Math.max(0.98, 1.45 - effRank * 0.1);
      return isFr
        ? `DÉG ${Math.round(dmg * 1.16)}/tick · Scie & Boomerang · ${bounces} rebonds · ${fmtCd(cd)}`
        : `DMG ${Math.round(dmg * 1.16)}/tick · Saw & Boomerang · ${bounces} bounces · ${fmtCd(cd)}`;
    }
    case 'arc': {
      const jumps = isAwakened ? 10 : 4 + Math.round(effRank);
      const cd = isAwakened ? 0.84 : Math.max(0.92, 1.44 - effRank * 0.1);
      return isFr
        ? `DÉG ${Math.round(dmg * 1.02)} · ${jumps} sauts · Étourdit · ${fmtCd(cd)}`
        : `DMG ${Math.round(dmg * 1.02)} · ${jumps} jumps · Stuns · ${fmtCd(cd)}`;
    }
    case 'quake': {
      const radiusM = ((6.8 + effRank * 0.95 + (isAwakened ? 1.0 : 0)) * Math.min(2.1, areaScale)).toFixed(1);
      const cd = isAwakened ? 1.2 : Math.max(1.3, 1.85 - effRank * 0.11);
      return isFr
        ? `DÉG ${Math.round(dmg * 1.32 * 1.55)} · Rayon ${radiusM} m · Fracture · ${fmtCd(cd)}`
        : `DMG ${Math.round(dmg * 1.32 * 1.55)} · Radius ${radiusM} m · Fracture · ${fmtCd(cd)}`;
    }
    case 'mortar': {
      const drops = 1;
      const cd = 0.7 * (isAwakened ? 1.18 : Math.max(1.18, (1.42 - effRank * 0.11) * 1.22)) + 1.0;
      return isFr
        ? `DÉG ${Math.round(dmg * 3.35)} · Monolithes ×${drops} · Impact lourd · ${fmtCd(cd)}`
        : `DMG ${Math.round(dmg * 3.35)} · Monoliths ×${drops} · Heavy impact · ${fmtCd(cd)}`;
    }
    case 'pylon': {
      const radiusM = ((6.0 + effRank * 0.95 + (isAwakened ? 1.5 : 0)) * areaScale).toFixed(1);
      const cd = isAwakened ? 1.85 : Math.max(1.85, 2.55 - effRank * 0.16);
      return isFr
        ? `Tourelle 8,2 s · Arcs ${Math.round(dmg * 1.38)} · Zone ${radiusM} m · ${fmtCd(cd)}`
        : `Turret 8.2 s · Arcs ${Math.round(dmg * 1.38)} · Field ${radiusM} m · ${fmtCd(cd)}`;
    }
    case 'scythe': {
      const blades = 1;
      const cd = getAegisCooldown(effRank, isAwakened);
      return isFr
        ? `DÉG ${Math.round(dmg * 2.75)} · Balayage 180° ×${blades} · +14%/niv · ${fmtCd(cd)}`
        : `DMG ${Math.round(dmg * 2.75)} · 180° sweep ×${blades} · +14%/lv · ${fmtCd(cd)}`;
    }
    case 'vortex': {
      const radiusM = ((5.8 + effRank * 0.78 + (isAwakened ? 1.6 : 0)) * 0.85 * Math.min(2.6, areaScale)).toFixed(1);
      const cd = getVortexCooldown(effRank);
      return isFr
        ? `Zone ${radiusM} m · Attraction 4,8 s · Effondrement 1,5 s · ${fmtCd(cd)}`
        : `Field ${radiusM} m · Pull 4.8 s · Collapse 1.5 s · ${fmtCd(cd)}`;
    }
    case 'whip': {
      const lashes = rank >= 3 ? 2 : 1;
      const cd = isAwakened ? 0.58 : Math.max(0.64, 0.96 - effRank * 0.07);
      return isFr
        ? `DÉG ${Math.round(dmg * 1.32)} · Directionnel ×${lashes} · ${fmtCd(cd)}`
        : `DMG ${Math.round(dmg * 1.32)} · Directional ×${lashes} · ${fmtCd(cd)}`;
    }
    case 'trail': {
      const lengthSec = (4.5 * (1 + Math.max(0, effRank - 1) * 0.18 + (isAwakened ? 0.18 : 0)) * Math.max(1.0, Math.min(2.8, areaScale))).toFixed(1);
      return isFr
        ? `DÉG ${Math.round(dmg * 1.25)}/tick · Longueur ${lengthSec} s · Largeur 1,75 m`
        : `DMG ${Math.round(dmg * 1.25)}/tick · Length ${lengthSec} s · Width 1.75 m`;
    }
    case 'star_boomerang': {
      const count = isAwakened ? 3 : effRank >= 3 ? 3 : 2;
      return isFr
        ? `DÉG ${Math.round(dmg * 2.05 * 0.67)} · Shuriken stellaire ×${count} · Retour 5×`
        : `DMG ${Math.round(dmg * 2.05 * 0.67)} · Stellated shuriken ×${count} · 5× return`;
    }
    case 'tesseract_mines': {
      const count = mineCount(rank);
      const cd = mineCooldown(effRank,isAwakened);
      return isFr
        ? `DÉG ${Math.round(dmg * 3.45)} · Mines ×${count} · Amorçage 0,40 s · Chaîne · ${fmtCd(cd)}`
        : `DMG ${Math.round(dmg * 3.45)} · Mines ×${count} · Arm 0.40s · Chain blast · ${fmtCd(cd)}`;
    }
    case 'pendulum': {
      const bobs = isAwakened ? 3 : effRank >= 1.5 ? 2 : 1;
      const rankT = Math.max(0, Math.min(1, (effRank - 1) / 4.24));
      const reachM = ((4.8 + rankT * 3.2 + (isAwakened ? 2.4 : 0)) * areaScale).toFixed(1);
      return isFr
        ? `DÉG ${Math.round(dmg * 2.45)} · Pendules ×${bobs} · Arc ${reachM} m · Brèche`
        : `DMG ${Math.round(dmg * 2.45)} · Bobs ×${bobs} · Arc ${reachM} m · Breach`;
    }
    case 'diapason': {
      const targets = isAwakened ? 3 : effRank >= 2 ? 2 : 1;
      const cd = isAwakened ? 1.55 : Math.max(1.65, 2.55 - (effRank - 1) * 0.22);
      return isFr
        ? `Onde ${Math.round(dmg * 1.2)} · Marques ×${targets} · Contagieux · ${fmtCd(cd)}`
        : `Pulse ${Math.round(dmg * 1.2)} · Marks ×${targets} · Contagious · ${fmtCd(cd)}`;
    }
    case 'guillotine': {
      const sizeM = ((4.6 + effRank * 0.58 + (isAwakened ? 0.55 : 0)) * 0.88 * areaScale).toFixed(1);
      const cd = getGuillotineCooldown(effRank, isAwakened);
      return isFr
        ? `DÉG ${Math.round(dmg * 3.25)} · Cadre ${sizeM} m · Crit central · ${fmtCd(cd)}`
        : `DMG ${Math.round(dmg * 3.25)} · Frame ${sizeM} m · Center crit · ${fmtCd(cd)}`;
    }
    case 'minkowski': {
      const clones = Math.min(6, Math.max(1, Math.ceil(rank * 0.75)));
      const spawnCd = Math.max(1.95, 4.6 - (effRank - 1) * 0.36);
      return isFr
        ? `DÉG ${Math.round(dmg * 1.15)} · Clones max ×${clones} · Invoc. ${fmtCd(spawnCd)}`
        : `DMG ${Math.round(dmg * 1.15)} · Max clones ×${clones} · Summon ${fmtCd(spawnCd)}`;
    }
    case 'prism_array': {
      const cd = getPrismCooldown(effRank, isAwakened);
      return isFr
        ? `Descente 1 s · Traque 2 s · Tir suivi 1,1 s · ${fmtCd(cd)}`
        : `Drop 1s · Track 2s · Follow beam 1.1s · ${fmtCd(cd)}`;
    }
    case 'hyperfold': {
      const polyCount = focusCount(rank);
      const cd = focusCooldown(rank);
      const focusDmg = Math.round(dmg * 2.2 * 1.33);
      return isFr
        ? `DÉG ${focusDmg} · ${polyCount} octaèdres tronqués homing · Focus 1s · Explosion +33% · ${fmtCd(cd)}`
        : `DMG ${focusDmg} · ${polyCount} homing truncated octahedra · Focus 1s · Blast +33% · ${fmtCd(cd)}`;
    }
    case 'solar_beam': {
      const beamW = Math.min(8.0, 3.8 * Math.max(0.8, Math.min(1.6, areaScale))).toFixed(1);
      const cd = Math.max(5.4, 7.2 - (rank - 1) * 0.35);
      return isFr
        ? `DÉG ${Math.round(dmg * 1.15 * (1 + (effRank - 1) * 0.22))}/tick · Faisceau ${beamW} m · Charge 1.1s · Tir 3.2s · ${fmtCd(cd)}`
        : `DMG ${Math.round(dmg * 1.15 * (1 + (effRank - 1) * 0.22))}/tick · Beam ${beamW} m · Charge 1.1s · Fire 3.2s · ${fmtCd(cd)}`;
    }
    case 'kaleideod': {
      const shards = Math.min(15, 13 + (effRank >= 3 ? 1 : 0) + (effRank >= 5 ? 1 : 0));
      const cd = Math.max(3.2, 4.5 - (rank - 1) * 0.22);
      const rayDmg = Math.max(1, Math.round(dmg * 0.1064 * (1 + (effRank - 1) * 0.18)));
      return isFr
        ? `DÉG ${rayDmg}/rayon · ${shards} fragments · Ralentit (récup. 1s) · ${fmtCd(cd)}`
        : `DMG ${rayDmg}/beam · ${shards} glass shards · Slow (1s recovery) · ${fmtCd(cd)}`;
    }
    case 'barrier_3d': {
      const segs = Math.min(8, Math.max(1, Math.round(effRank) + 1));
      const holdSec = Math.round(5 + (effRank - 1));
      const wallHp = Math.round(effRank) * 140;
      const cd = Math.max(1.6, 2.5 - (effRank - 1) * 0.18);
      const contactDmg = Math.round(dmg * (1.85 + (effRank - 1) * 0.25) * 0.95);
      return isFr
        ? `Mur ${wallHp} PV · Contact ${contactDmg} · ${segs} seg. · ${holdSec} s · ${fmtCd(cd)}`
        : `Wall ${wallHp} HP · Contact ${contactDmg} · ${segs} seg. · ${holdSec} s · ${fmtCd(cd)}`;
    }
    case 'cube_volley': {
      const rawStep = Math.floor((Math.max(1, rank) - 1) / 2);
      const cubes = 3 + rawStep;
      const cd = Math.max(0.62, 1.18 - rawStep * 0.14 - (effRank - 1) * 0.04);
      return isFr
        ? `DÉG ${Math.round(dmg * 1.08)} · Cubes ×${cubes} · Arc 0 perce · ${fmtCd(cd)}`
        : `DMG ${Math.round(dmg * 1.08)} · Cubes ×${cubes} · Arc 0 pierce · ${fmtCd(cd)}`;
    }
    default:
      return '';
  }
}

export function getUpgradeTags(id: AbilityId, currRank: number, nextRank: number): string[] {
  const isNew = currRank === 0;
  const wDef = id in WEAPON_DEFS ? WEAPON_DEFS[id as WeaponId] : undefined;
  const isVariantTier = Boolean(wDef?.variantRank && nextRank === wDef.variantRank);
  const isAwakened = wDef ? nextRank >= wDef.maxRank : false;
  const variantCount = wDef?.variants?.length ?? 0;

  const pushTierTag = (tags: string[]) => {
    if (isVariantTier) {
      tags.push(`${variantCount} Variant Choices`);
    } else if (isAwakened) {
      tags.push('Ultimate Tier');
    }
  };

  switch (id) {
    case 'passive_extension': return ['HP ×1.15'];
    case 'passive_spectral_void': return ['+5% speed'];
    case 'passive_renaissance': return ['+5%', '50% HP', '∞'];
    case 'passive_dimensional_dodge': return ['+5%', '×2 time', isNew ? '1 s' : '+0.3 s'];
    case 'passive_warp_acceleration': return ['+8% · 2 s'];
    case 'passive_gravitational_anchor': return ['+15% · 6 m'];
    case 'passive_damage':
      return ['All weapons +19% dmg', `Max Lv.${PASSIVE_DEFS.passive_damage.maxRank}`];
    case 'passive_reload':
      return ['All weapons +15% speed', `Max Lv.${PASSIVE_DEFS.passive_reload.maxRank}`];
    case 'passive_area':
      return ['All weapons +8.5% size', `Max Lv.${PASSIVE_DEFS.passive_area.maxRank}`];
    case 'passive_hull':
      return ['Player +90 max HP', '+0.35 HP/s'];
    case 'passive_crit':
      return ['All weapons +13% crit', '×2.2 + wave'];
    case 'passive_vampirism':
      return ['Player +5 HP/kills (≤100/s)', '+12% magnet'];
    case 'passive_echo':
      return ['All weapons +15% echo', 'Phantom recast'];
    case 'passive_thorns':
      return ['Absorb shield', 'Heavy repulse'];
    case 'passive_reactive_armor':
      return ['-25% dmg taken', 'Repulse wave'];
    case 'lance': {
      const prevEff = currRank === 0 ? 0 : getNormalizedWeaponRank('lance', currRank);
      const nextEff = getNormalizedWeaponRank('lance', nextRank);
      const prevCount = currRank === 0 ? 0 : currRank >= 6 ? 3 : prevEff >= 3 ? 2 : 1;
      const nextCount = isAwakened ? 3 : nextEff >= 3 ? 2 : 1;
      const tags: string[] = [];
      if (isNew) tags.push('+weapon');
      pushTierTag(tags);
      tags.push('+damage');
      if (isNew || nextCount > prevCount) tags.push('+1 lance');
      else tags.push('+pierce');
      return tags;
    }
    case 'laser': {
      const tags: string[] = [];
      if (isNew) tags.push('+weapon');
      pushTierTag(tags);
      tags.push('+rays', '+damage');
      return tags;
    }
    case 'orbit': {
      const tags: string[] = [];
      if (isNew) tags.push('+weapon');
      pushTierTag(tags);
      tags.push('Pass-through', '+orbit power');
      return tags;
    }
    case 'familiar': {
      const tags: string[] = [];
      if (isNew) tags.push('+weapon');
      pushTierTag(tags);
      tags.push('+sentinels', 'Split targets', '+cadence');
      return tags;
    }
    case 'disc': {
      const tags: string[] = [];
      if (isNew) tags.push('+weapon');
      pushTierTag(tags);
      tags.push('Saw & Boomerang', '+1 bounce');
      return tags;
    }
    case 'arc': {
      const tags: string[] = [];
      if (isNew) tags.push('+weapon');
      pushTierTag(tags);
      tags.push('Stun', '+chain jumps');
      return tags;
    }
    case 'quake': {
      const tags: string[] = [];
      if (isNew) tags.push('+weapon');
      pushTierTag(tags);
      tags.push('Armor fracture', '+radius');
      return tags;
    }
    case 'mortar': {
      const tags: string[] = [];
      if (isNew) tags.push('+weapon');
      pushTierTag(tags);
      tags.push('Heavy impact', '+damage', '+cadence');
      return tags;
    }
    case 'pylon': {
      const tags: string[] = [];
      if (isNew) tags.push('+weapon');
      pushTierTag(tags);
      tags.push('8.2s Turret + Arcs', '+field');
      return tags;
    }
    case 'scythe': {
      const tags: string[] = [];
      if (isNew) tags.push('+weapon');
      pushTierTag(tags);
      tags.push('180° sweep', '+14% blade size', '+damage');
      return tags;
    }
    case 'vortex': {
      const tags: string[] = [];
      if (isNew) tags.push('+weapon');
      pushTierTag(tags);
      tags.push('Pull + Implosion', '+radius');
      return tags;
    }
    case 'whip': {
      const tags: string[] = [];
      if (isNew) tags.push('+weapon');
      pushTierTag(tags);
      tags.push('Directional', nextRank >= 3 ? 'Front + Back' : '+range');
      return tags;
    }
    case 'trail': {
      const tags: string[] = [];
      if (isNew) tags.push('+weapon');
      pushTierTag(tags);
      tags.push('Prism ribbon', '+length / duration', 'Slows');
      return tags;
    }
    case 'star_boomerang': {
      const prevEff = currRank === 0 ? 0 : getNormalizedWeaponRank('star_boomerang', currRank);
      const nextEff = getNormalizedWeaponRank('star_boomerang', nextRank);
      const prevCount = currRank === 0 ? 0 : prevEff >= 3 ? 3 : 2;
      const nextCount = isAwakened ? 3 : nextEff >= 3 ? 3 : 2;
      const tags: string[] = [];
      if (isNew) tags.push('+weapon');
      pushTierTag(tags);
      tags.push('Piercing Return');
      if (nextCount > prevCount) tags.push(`+${nextCount - prevCount} star`);
      else tags.push('+damage');
      return tags;
    }
    case 'tesseract_mines': {
      const prevCount = mineCount(currRank);
      const nextCount = mineCount(nextRank);
      const tags: string[] = [];
      if (isNew) tags.push('+weapon');
      pushTierTag(tags);
      tags.push('0.40s arming mines');
      if (nextCount > prevCount) tags.push(`+${nextCount - prevCount} mine`);
      else tags.push('+blast radius');
      return tags;
    }
    case 'pendulum': {
      const tags: string[] = [];
      if (isNew) tags.push('+weapon');
      pushTierTag(tags);
      tags.push('Rosette sweep', '+arc reach');
      return tags;
    }
    case 'diapason': {
      const tags: string[] = [];
      if (isNew) tags.push('+weapon');
      pushTierTag(tags);
      tags.push('Contagious resonance', '+pulse radius');
      return tags;
    }
    case 'guillotine': {
      const tags: string[] = [];
      if (isNew) tags.push('+weapon');
      pushTierTag(tags);
      tags.push('Frame cleave', isNew ? 'Center crit' : '+cadence');
      return tags;
    }
    case 'minkowski': {
      const tags: string[] = [];
      if (isNew) tags.push('+weapon');
      pushTierTag(tags);
      tags.push('Autonomous clones', '+max clones');
      return tags;
    }
    case 'prism_array': {
      const tags: string[] = [];
      if (isNew) tags.push('+weapon');
      pushTierTag(tags);
      tags.push('Bifrost strike', '+max prisms', '+damage');
      return tags;
    }
    case 'hyperfold': {
      const prevCount = currRank === 0 ? 0 : focusCount(currRank);
      const nextCount = focusCount(isAwakened ? 6 : Math.min(5, nextRank));
      const tags: string[] = [];
      if (isNew) tags.push('+weapon');
      pushTierTag(tags);
      tags.push('Focus 4D', 'Homing blast');
      if (nextCount > prevCount) tags.push(`+${nextCount - prevCount} poly`);
      else tags.push('+damage');
      return tags;
    }
    case 'solar_beam': {
      const tags: string[] = [];
      if (isNew) tags.push('+weapon');
      pushTierTag(tags);
      tags.push('Solar beam 3.8m', '+22% DMG', '-0.35s CD');
      return tags;
    }
    case 'kaleideod': {
      const prevEff = currRank === 0 ? 0 : getNormalizedWeaponRank('kaleideod', currRank);
      const nextEff = getNormalizedWeaponRank('kaleideod', nextRank);
      const prevShards = currRank === 0 ? 0 : Math.min(15, 13 + (prevEff >= 3 ? 1 : 0) + (prevEff >= 5 ? 1 : 0));
      const nextShards = Math.min(15, 13 + (nextEff >= 3 ? 1 : 0) + (nextEff >= 5 ? 1 : 0));
      const tags: string[] = [];
      if (isNew) tags.push('+weapon');
      pushTierTag(tags);
      tags.push(nextShards > prevShards && !isNew ? '+1 glass shard' : '13–15 glass shards', '+18% DMG', '-0.22s CD');
      return tags;
    }
    case 'barrier_3d': {
      const tags: string[] = [];
      if (isNew) tags.push('+weapon');
      pushTierTag(tags);
      tags.push(isNew ? '140 HP wall' : '+140 wall HP', '+1 wall segment', '+1 s hold', 'Ricochet wall');
      return tags;
    }
    case 'cube_volley': {
      const prevCount = currRank === 0 ? 0 : 3 + Math.floor((currRank - 1) / 2);
      const nextCount = 3 + Math.floor((nextRank - 1) / 2);
      const tags: string[] = [];
      if (isNew) tags.push('+weapon');
      pushTierTag(tags);
      if (isNew || nextCount > prevCount) tags.push('+1 cube');
      tags.push('+cadence', '+damage');
      return tags;
    }
    default:
      return [];
  }
}

export function localizeArenaLabel(arenaId: SpawnArenaId, lang: 'fr' | 'en'): string {
  if (lang !== 'fr') return ARENA_LABELS[arenaId] ?? arenaId;
  switch (arenaId) {
    case 'base':
      return 'Royaume des Cubes';
    case 'fog_desert':
      return 'Cité des Tétraèdres';
    case 'abyss':
      return 'Arène des Tores';
    case 'colossal_island':
      return 'Citadelle des Octaèdres';
    case 'columns_zone':
      return 'Les Pylônes';
    case 'hourglass_sanctum':
      return 'Les Gardiens du Temps';
  }
}

export function localizeArenaModifier(mod: ArenaModifier, lang: 'fr' | 'en'): string {
  if (lang !== 'fr') return mod.description;
  switch (mod.id) {
    case 'mod_reach':
      return '+18% zone et portée des rayons';
    case 'mod_tempo':
      return '+15% cadence de tir et +8% mobilité';
    case 'mod_force':
      return '+16% dégâts bruts et +25% portée d’aimant';
    case 'mod_balance':
      return '+10% dégâts, +10% cadence et +10% rayon';
    default:
      return mod.description;
  }
}

export function localizeBiomeDescription(desc: string, lang: 'fr' | 'en'): string {
  if (lang !== 'fr') return desc;
  const map: Record<string, string> = {
    'Alabaster chalk & obsidian slabs': 'Craie d’albâtre & dalles d’obsidienne',
    'Brutalist concrete & machined brass': 'Béton brutaliste & laiton usiné',
    'Amber hexagonal tessellation': 'Pavage hexagonal ambré',
    'Graphite & ivory strata': 'Strates graphite & ivoire',
    'Crimson slate concentric rings': 'Anneaux concentriques ardoise carmin',
    'Perlin fog desert': 'Désert de brume Perlin',
    'Dark obsidian subterranean vault': 'Voûte souterraine d’obsidienne',
    'Hypostyle column chamber': 'Salle des colonnes hypostyles',
    'Archipelago islands & void bridges': 'Archipel d’îles & ponts du vide',
  };
  return map[desc] ?? desc;
}

export function localizePlayerFormDescription(descOrTier: string | PlayerFormTier, lang: 'fr' | 'en'): string {
  if (typeof descOrTier !== 'string') {
    if (lang === 'fr') {
      switch (descOrTier) {
        case 1:
          return 'Tesseract creux à arêtes simples';
        case 2:
          return 'Tesseract creux à cadre orbital';
        case 3:
          return 'Tesseract creux à double rotation 4D';
        case 4:
          return 'Tesseract creux intégral renforcé';
      }
    }
    return getPlayerFormDescription(descOrTier);
  }
  if (lang !== 'fr') return descOrTier;
  const map: Record<string, string> = {
    'Hollow tesseract with simple edges': 'Tesseract creux à arêtes simples',
    'Hollow tesseract with orbital frame': 'Tesseract creux à cadre orbital',
    'Hollow tesseract with dual 4D rotation': 'Tesseract creux à double rotation 4D',
    'Reinforced integral hollow tesseract': 'Tesseract creux intégral renforcé',
  };
  return map[descOrTier] ?? descOrTier;
}

export function localizeDimensionProfile(
  dim: DimensionProfile,
  lang: 'fr' | 'en'
): {
  title: string;
  difficultyLabel: string;
  enemyFocusLabel: string;
  bossTitle: string;
  regimeLabel: string;
} {
  if (lang !== 'fr') {
    return {
      title: dim.title,
      difficultyLabel: dim.difficultyLabel,
      enemyFocusLabel: dim.enemyFocusLabel,
      bossTitle: dim.bossTitle,
      regimeLabel: dim.regimeLabel,
    };
  }
  const titleMap: Record<string, string> = {
    'Manifold of Swarms': 'Variété des Nuées',
    'Manifold of the Shattered Prism': 'Variété du Prisme Brisé',
    'Manifold Beyond the Horizon': 'Variété Au-Delà de l’Horizon',
    'Manifold of Monoliths': 'Variété des Monolithes',
    'Manifold of the 4D Echo': 'Variété de l’Écho 4D',
    'Manifold of Gray Blades': 'Variété des Lames Grises',
    'Manifold of the Geodesic Curve': 'Variété de la Courbe Géodésique',
    'Manifold of the Living Void': 'Variété du Vide Vivant',
  };
  const diffMap: Record<string, string> = {
    'Very Easy': 'Très Facile',
    Easy: 'Facile',
    Standard: 'Standard',
    Hard: 'Difficile',
    'Extreme · Elite': 'Extrême · Élite',
  };
  const focusMap: Record<string, string> = {
    'Tetrahedral Swarms': 'Nuées Tétraédriques',
    'Prisms & Casters': 'Prismes & Lanceurs',
    'Fission Hexahedra': 'Hexaèdres à Fission',
    'Armored Phalanxes': 'Phalanges Blindées',
    'Gyroscopes & Monoliths': 'Gyroscopes & Monolithes',
  };
  const bossMap: Record<string, string> = {
    'Icosahedral Warden': 'Gardien Icosaédrique',
    'Sovereign of Edges': 'Souverain des Arêtes',
    'Polyhedral Colossus': 'Colosse Polyédrique',
    'Obsidian Matrix': 'Matrice d’Obsidienne',
    'Sentinel of the Plane': 'Sentinelle du Plan',
    'Fractured Leviathan': 'Léviathan Fracturé',
  };
  const regimeLabel =
    dim.regime === 'swarm'
      ? 'Nuée Massive'
      : dim.regime === 'elite'
        ? 'Anomalies Élites'
        : 'Chaos Mixte';
  return {
    title: titleMap[dim.title] ?? dim.title,
    difficultyLabel: diffMap[dim.difficultyLabel] ?? dim.difficultyLabel,
    enemyFocusLabel: focusMap[dim.enemyFocusLabel] ?? dim.enemyFocusLabel,
    bossTitle: bossMap[dim.bossTitle] ?? dim.bossTitle,
    regimeLabel,
  };
}

export function localizeEnemyCatalogEntry(
  kind: EnemyKind,
  lang: 'fr' | 'en'
): { description: string; trait: string } {
  const base = ENEMY_CATALOG[kind];
  if (lang !== 'fr') return { description: base.description, trait: base.trait };
  const frMap: Record<EnemyKind, { description: string; trait: string }> = {
    tetra_dart: {
      description: 'Dard Tétraédrique',
      trait: 'Converge rapidement en essaims polyédriques serrés.',
    },
    cube_scout: {
      description: 'Éclaireur Cubique',
      trait: 'Mini-cube véloce chargeant en meutes orthogonales.',
    },
    torus_disc: {
      description: 'Disque Annulaire',
      trait: 'Anneau plat rapide décrivant des approches courbes.',
    },
    octa_drone: {
      description: 'Drone Octaédrique',
      trait: 'Avance régulièrement en formation géométrique disciplinée.',
    },
    pylon_spark: {
      description: 'Éclat de Pylône',
      trait: 'Aiguille monolithique rapide surgissant des bastions.',
    },
    cube_heavy: {
      description: 'Lourd Hexaédrique',
      trait: 'Se fracture en 2 Éclaireurs Cubiques rapides à sa destruction.',
    },
    cube_artillery: {
      description: 'Élite · Artilleur Cubique',
      trait: 'Cube percé tirant un cube chromé à lueur rouge autour de vous sur zone d’impact anticipée.',
    },
    cube_fort: {
      description: 'Élite · Le Fort',
      trait: 'Cube fortifié immobile en production : assemble 3 à 5 éclaireurs qui chargent ensemble à vive allure.',
    },
    tetra_archer: {
      description: 'Élite · Tétraèdre Évidé',
      trait: 'Vise via un laser pointillé virant au rouge en 2 s puis tire une flèche rapide courbe sans demi-tour.',
    },
    tetra_laser: {
      description: 'Élite · Tétraèdre Laser',
      trait: 'Deux triangles superposés autour d’une sphère électrique ; pointe puis tire un fin rayon laser rouge.',
    },
    prism_turret: {
      description: 'Tourelle Prisme Triangulaire',
      trait: 'Alterne 5 motifs de tirs laser télégraphés à longue portée.',
    },
    orb_caster: {
      description: 'Lanceur Géodésique',
      trait: 'Maintient la distance et tire des sphères carmin esquivables en 3D.',
    },
    spike_star: {
      description: 'Polyèdre Étoilé',
      trait: 'Marque une brève pause avant de fendre en ligne droite.',
    },
    dodeca_guard: {
      description: 'Sentinelle Dodécaédrique',
      trait: 'Encaisse de lourds impacts pour ouvrir la voie aux essaims.',
    },
    torus_weaver: {
      description: 'Tisseur Toroïdal',
      trait: 'Orbite à mi-distance, charge un cœur 1 s puis le projette vers vous.',
    },
    torus_sentinel: {
      description: 'Élite · Tore Gyroscopique',
      trait: 'Double anneau gyroscopique libérant ondes annulaires et salves radiales.',
    },
    torus_healer: {
      description: 'Élite · Tore Soigneur',
      trait: 'Triple anneau libérant 2 à 4 impulsions aurore soignant +10 % PV max à tous les ennemis (Boss inclus) à 10 m.',
    },
    chrono_sentinel: {
      description: 'Sablier Chronos',
      trait: 'Sentinelle blindée déclenchant ondes sismiques et salves radiales télégraphées.',
    },
    octa_prism: {
      description: 'Élite · Prisme Octaédrique',
      trait: 'Double pyramide cristalline tirant des rafales triples et éventails d’orbes.',
    },
    octa_summoner: {
      description: 'Élite · Octaèdre Invocateur',
      trait: 'Invoque 4 mini-octaèdres rapides toutes les 3 s en sacrifiant 10 % de ses PV max à chaque vague.',
    },
    octa_shielder: {
      description: 'Élite · Octaèdre Champ de Force',
      trait: 'Dôme facetté diamant absorbant 100 % des dégâts à l’intérieur et faisant ricocher les projectiles jusqu’à rupture.',
    },
    obelisk_colossus: {
      description: 'Obélisque Monolithique',
      trait: 'Masse géométrique imposante exerçant une pression constante au contact.',
    },
    pylon_warden: {
      description: 'Élite · Gardien Pylône',
      trait: 'Obélisque d’élite combinant lasers de précision et tirs paraboliques.',
    },
    pylon_tesla: {
      description: 'Élite · Pylône Tesla',
      trait: 'Zone électrique géométrique de 5 m fouettant continuellement le joueur d’arcs dès son entrée.',
    },
    pylon_amplifier: {
      description: 'Élite · Pylône Avancé',
      trait: 'Aura invisible de 5 m pulsant chaque seconde : +10 % PV, vitesse et dégâts cumulables sur alliés non-Boss.',
    },
    boss_architect: {
      description: 'Colosse · Architecte Cubique',
      trait: 'Citadelle de cubes imbriqués tirant des mortiers cubiques, fentes croisées et sauts.',
    },
    boss_seraph: {
      description: 'Colosse · Séraphin Cubique',
      trait: 'Astrolabe à cadres carrés projetant des blocs paraboliques et rayons balayants.',
    },
    boss_leviathan: {
      description: 'Colosse · Léviathan Forteresse',
      trait: 'Forteresse cubique à gradins : triple onde sismique, barrages paraboliques et escorte.',
    },
    boss_mirage: {
      description: 'Colosse · Tétraèdre Mirage',
      trait: 'Doubles pyramides se téléportant dans la brume en tirant des flèches incurvées.',
    },
    boss_dunespire: {
      description: 'Colosse · Tétraèdre Inversé',
      trait: 'Pyramide-sablier créant des puits gravitationnels, anneaux et salves de flèches.',
    },
    boss_sirocco: {
      description: 'Colosse · Pyramide Sirocco',
      trait: 'Rotors pyramidaux contrarotatifs balayant des couloirs de vent et flèches spirales.',
    },
    boss_caryatid: {
      description: 'Colosse · Sanctuaire des Pylônes',
      trait: 'Sanctuaire à 4 pylônes érigeant des piliers et tirant des lasers à ricochet.',
    },
    boss_keystone: {
      description: 'Colosse · Arche des Pylônes',
      trait: 'Arche monolithique fendant l’arène en couloirs linéaires et impacts radiaux.',
    },
    boss_architrave: {
      description: 'Colosse · Treillis Hypostyle',
      trait: 'Linteau monumental projetant des cages de lasers et blocs paraboliques.',
    },
    boss_eclipse: {
      description: 'Colosse · Tore Éclipse',
      trait: 'Noyau d’obsidienne cerclé de tores incandescents, ondes annulaires et orbes guidées.',
    },
    boss_abyssal_bell: {
      description: 'Colosse · Résonateur Torique',
      trait: 'Cloche à tores concentriques sonnant des ondes sonar internes puis externes.',
    },
    boss_null_hydra: {
      description: 'Colosse · Hydre des Tores',
      trait: 'Trois têtes gyro-toriques balayant un triangle rotatif de lasers du vide.',
    },
    boss_bridgebreaker: {
      description: 'Colosse · Colosse Octaédrique',
      trait: 'Octaèdre ailé cristallin déchaînant des murs sismiques et salves latérales.',
    },
    boss_maelstrom: {
      description: 'Colosse · Vortex Octa-Stellé',
      trait: 'Octaèdres stellés alternant marées d’attraction/répulsion et spirales d’aiguilles.',
    },
    boss_sovereign: {
      description: 'Colosse · Souverain Hyper-Octaèdre',
      trait: 'Hyper-octaèdre 4D enchaînant Étoile Prismatique, Siège Orbital et Convergence.',
    },
    chrono_warden: {
      description: 'Gardien · Sablier Rembobineur',
      trait: 'Rembobinage (1 à 5 charges) : sous 50 % PV, se téléporte 10 m en arrière avec glitch temporel et regagne +25 % PV max.',
    },
    chrono_sniper: {
      description: 'Gardien · Sablier de Stase',
      trait: 'Engage à 7 m et tire un rayon de stase toutes les 0,3 s : malus cumulable -1 % cadence, vitesse et stats (dissipé en 1 s à sa mort).',
    },
    chrono_lancer: {
      description: 'Gardien · Sablier Fulgu-Dash',
      trait: 'Dash Temporel (1 à 5 charges) : au-delà de 15 m, fonce de 10 m en 0,5 s avec traînée dorée.',
    },
    chrono_phantom: {
      description: 'Gardien · Sablier Phasing',
      trait: 'Esquive de Phase : 33 % de chance face à un tir/coup imminent de dasher de 5 m sur le côté en 0,5 s tout en étant invincible.',
    },
    chrono_dialist: {
      description: 'Gardien · Sablier Astrolabe',
      trait: 'Bulle de Dilatation : projette un cadran de 4 s ralentissant le joueur (-30 %) et accélérant les Gardiens (+30 %).',
    },
    chrono_echo: {
      description: 'Gardien · Sablier Rémanent',
      trait: 'Écho du Passé : génère une silhouette spectrale rejouant ses déplacements et sa dernière attaque avec 2 s de décalage.',
    },
    chrono_summoner: {
      description: 'Gardien · Invocateur Temporel',
      trait: 'Invoque des essaims de mini-sabliers rapides et fragiles toutes les 3,6 s qui ralentissent le joueur au contact.',
    },
    chrono_mini: {
      description: 'Gardien · Mini-Sablier',
      trait: 'Mini-sablier rapide et fragile invoqué qui ralentit le joueur (-32 % pendant 1,8 s) au contact.',
    },
    boss_chronos_sovereign: {
      description: 'Colosse · Souverain des Sabliers',
      trait: 'Sablier royal combinant charges de Rembobinage, cadrans de Dilatation géants et faisceaux temporels croisés.',
    },
    boss_paradox_astrolabe: {
      description: 'Colosse · Astrolabe du Paradoxe',
      trait: 'Astrolabe céleste à triple anneau cumulant Écho du Passé (2 s), Dash Temporel et barrages de stase.',
    },
  };
  return frMap[kind] ?? { description: base.description, trait: base.trait };
}

export function localizeEnemyModifierMeta(
  modId: EnemyModifierId,
  lang: 'fr' | 'en'
): { label: string; description: string } {
  const base = ENEMY_MODIFIER_META[modId];
  if (lang !== 'fr') return { label: base.label, description: base.description };
  const frMap: Record<EnemyModifierId, { label: string; description: string }> = {
    glitch: {
      label: 'Glitch',
      description: 'Cisailles N&B · Ruée spatiale télégraphiée à distance sûre · PV ×4,2',
    },
    big: {
      label: 'Colossal',
      description:
        'Taille ×2,6 · PV ×5,6 · Onde lourde au sol · Aura Géant fortifiant les alliés proches · Immunisé au recul',
    },
    phase: {
      label: 'Phasique',
      description:
        'Vitesse +42% · Esquives latérales rythmées · Aura d’Esquive accélérant les alliés proches (+28%)',
    },
    aegis: {
      label: 'Blindé',
      description:
        'Blindage obsidienne en 4 paliers (×2 à ×5 PV et 12–30% d’absorption, éclate à la mort)',
    },
    volatile: {
      label: 'Volatil',
      description: 'Détonation thermique télégraphiée (0,45 s) après la mort, sanctionnant le corps-à-corps',
    },
    siphon: {
      label: 'Prisme Siphon',
      description: 'Impulsions gravitationnelles périodiques télégraphiées et onde électrostatique',
    },
    miniboss: {
      label: 'Mini-Boss',
      description:
        'Commandant d’escouade sans barre PV · Aura de guerre sur 3–6 gardes · Projectiles à l’échelle · Forte prime XP',
    },
    nemesis: {
      label: 'Némésis Vorace',
      description: 'Chasseur d’apex · Faisceau directionnel télégraphié, aura corruptrice, escorte et prime majeure',
    },
  };
  return frMap[modId] ?? { label: base.label, description: base.description };
}

export function localizeRelicPower(
  power: RelicPowerCatalogEntry,
  lang: 'fr' | 'en'
): { label: string; colorName: string; rarityLabel: string; durationLabel: string; description: string } {
  if (lang !== 'fr') return power;
  switch (power.type) {
    case 'nova':
      return {
        label: 'Tesseract Nova',
        colorName: 'Tesseract Blanc',
        rarityLabel: 'Commune',
        durationLabel: 'Instantané',
        description: 'Déclenche une onde de choc 4D sur 45 m réduisant les ennemis touchés à 50 % de leurs PV.',
      };
    case 'magnet':
      return {
        label: 'Tesseract Aimant · Attraction',
        colorName: 'Tesseract Rouge',
        rarityLabel: 'Commune',
        durationLabel: 'Instantané',
        description: 'Attire instantanément tous les cristaux de liquide sombre dans un rayon de 36 m.',
      };
    case 'heal':
      return {
        label: 'Tesseract Soin',
        colorName: 'Tesseract Vert',
        rarityLabel: 'Commune',
        durationLabel: 'Instantané',
        description: 'Restaure 25 % de vos PV max et repousse les polyèdres proches.',
      };
    case 'frenzy':
      return {
        label: 'Tesseract Frénésie · Surcharge',
        colorName: 'Tesseract Jaune',
        rarityLabel: 'Rare',
        durationLabel: '6 secondes',
        description: 'Multiplie la cadence de tir et la vitesse de recharge de tout votre arsenal par ×3.',
      };
    case 'chronos':
      return {
        label: 'Tesseract Chronos · Stase Temporelle',
        colorName: 'Tesseract Cyan',
        rarityLabel: 'Peu commune',
        durationLabel: '7 secondes',
        description: 'Ralentit de 80 % tous les ennemis, lasers et projectiles hostiles dans l’arène.',
      };
    case 'mirror_clone':
      return {
        label: 'Tesseract Miroir · Double 4D',
        colorName: 'Tesseract Violet',
        rarityLabel: 'Peu commune',
        durationLabel: '12 secondes',
        description: 'Matérialise votre double translucide qui patrouille et réplique vos armes à 50 % de puissance.',
      };
    case 'singularity':
      return {
        label: 'Tesseract Singularité · Monolithe',
        colorName: 'Tesseract Obsidienne & Magenta',
        rarityLabel: 'Peu commune',
        durationLabel: '4,5 secondes',
        description:
          'Déploie un monolithe 4D d’obsidienne qui contracte l’espace, regroupe les ennemis proches en un point et les broie en continu.',
      };
    case 'aegis_shield':
      return {
        label: 'Tesseract Égide · Bastion 4D',
        colorName: 'Tesseract Cobalt & Blanc',
        rarityLabel: 'Peu commune',
        durationLabel: '5,5 secondes',
        description:
          'Érige un bastion géométrique 4D rendant invincible, repoussant les ennemis au contact et neutralisant les projectiles hostiles.',
      };
    case 'colossus':
      return {
        label: 'Tesseract Colosse · Armes +50 %',
        colorName: 'Tesseract Orange',
        rarityLabel: 'Peu commune',
        durationLabel: '10 secondes',
        description:
          'Agrandit de +50 % la taille de toutes vos armes, projectiles, faisceaux, lames et zones d’effet.',
      };
  }
}

export function localizePassiveDef(
  def: PassiveDefinition,
  lang: 'fr' | 'en'
): { shortName: string; title: string; description: string } {
  if (lang === 'fr') {
    return { shortName: def.shortName, title: def.title, description: def.description };
  }
  const enMap: Record<PassiveId, { shortName: string; title: string; description: string }> = {
    passive_damage: {
      shortName: 'Might',
      title: 'All weapons: +19% global damage',
      description: 'Amplifies the damage of every active weapon (+19% per rank).',
    },
    passive_reload: {
      shortName: 'Cadence',
      title: 'All weapons: +15% attack cadence',
      description: 'Accelerates fire rate and recharge speed across all active weapons (+15% per rank).',
    },
    passive_area: {
      shortName: 'Amplitude',
      title: 'All weapons: +8.5% size & reach',
      description: 'Expands beams, projectiles, zones, orbits, and blasts for every weapon (+8.5% per rank).',
    },
    passive_hull: {
      shortName: 'Hull',
      title: 'Player: +90 max HP & +0.35 HP/s',
      description: 'Reinforces only the player Tesseract: +90 max HP and +0.35 HP/s regeneration.',
    },
    passive_crit: {
      shortName: 'Precision',
      title: 'All weapons: +13% crit (×2.2 + crimson flash)',
      description: 'All active weapons can trigger a crimson critical flash for ×2.2 damage (+13% per rank).',
    },
    passive_vampirism: {
      shortName: 'Siphon',
      title: 'Player: +5 HP on kill streak (max 100 HP/s) & +12% magnet',
      description: 'Restores +5 HP to the player on kill streaks (capped at 100 HP/s max) and pulls particles +12% farther per rank.',
    },
    passive_echo: {
      shortName: 'Echo',
      title: 'All weapons: +15% phantom double cast',
      description: 'Chance for every active weapon to immediately replay its attack in echo (+15% per rank, 75% cap).',
    },
    passive_thorns: {
      shortName: 'Shield',
      title: 'Blocks 1 hit + heavy repulse wave',
      description: 'Rechargeable shield that negates one hit and violently knocks back enemies.',
    },
    passive_reactive_armor: {
      shortName: 'Plating',
      title: '-25% damage taken / rank',
      description: 'Reduces incoming damage by 25% per rank (-75% cap) with a repulse pulse.',
    },
    passive_extension: {
      shortName: 'Extension',
      title: '+15% max HP multiplier',
      description: 'Extends Tesseract hull capacity (+15% max HP per rank, restoring 50% of gained HP, max rank 3).',
    },
    passive_spectral_void: {
      shortName: 'Spectral',
      title: '+5% velocity per rank',
      description: 'Increases movement speed in the Tesseract (+5% per rank, max rank 8).',
    },
    passive_renaissance: {
      shortName: 'Renaissance',
      title: '5% chance to revive with 50% HP (∞)',
      description: '5% chance per rank, repeatable on lethal blows (∞), to revive at half health with an explosive blast.',
    },
    passive_dimensional_dodge: {
      shortName: '4D Dodge',
      title: '5% chance on hit to shift time',
      description: 'Shifts reality on hit: accelerates time ×2 and grants ×2 speed for 1s (+0.3s per rank, 2.5s max) with a 1000ms Zap trail in co-op, marking the attacker.',
    },
    passive_warp_acceleration: {
      shortName: 'Warp Speed',
      title: '+8% fire rate per rank on acceleration',
      description: 'Chain movement bursts: accelerate past 5 units/s and your weapons recharge faster for 2 s (+8% fire rate per rank). Drop below 3 units/s to rearm.',
    },
    passive_gravitational_anchor: {
      shortName: 'Anchor',
      title: 'Close-range repulsion & slow',
      description: 'Repels and slows nearby non-boss enemies within 6 units (+15% per rank).',
    },
  };
  return enMap[def.id] ?? { shortName: def.shortName, title: def.title, description: def.description };
}

