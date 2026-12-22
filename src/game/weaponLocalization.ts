import type {
  UltimateVariantDef,
  UltimateVariantId,
  WeaponDefinition,
  WeaponId,
  WeaponVariantDef,
  WeaponVariantId,
} from './types';
import type { Language } from './i18n';

export interface LocalizedWeaponBase {
  shortName: string;
  title: string;
  description: string;
}

export type WeaponRole = 'zone' | 'boss' | 'speed' | 'defense';

export const WEAPON_ROLE_TEXT_CLASS: Record<WeaponRole, string> = {
  zone: 'text-[#0369A1]',
  boss: 'text-[#BE123C]',
  speed: 'text-[#047857]',
  defense: 'text-[#4338CA]',
};

export interface RawBranchText {
  name: string;
  tagline: string;
  description: string;
}

export interface LocalizedBranchText extends RawBranchText {
  role: WeaponRole;
  keywords: string;
}

function inferBranchRole(text: string): WeaponRole {
  const s = text.toLowerCase();
  if (/bouclier|barri|mur|stase|gel|ralent|étourdi|shield|wall|barrier|stasis|slow|stun|deflect|renvoi/.test(s)) return 'defense';
  if (/boss|lourd|exécut|crit|fissure|concentr|heavy|execute|pierce|focus|armor|perce|sniper/.test(s)) return 'boss';
  if (/cadence|rapide|vitesse|recharge|gatling|speed|fast|rapid|cd|cooldown|chain|chaîne|rebond|ricochet/.test(s)) return 'speed';
  return 'zone';
}

function compactKeywords(tagline: string): string {
  const parts = tagline
    .split(/[·•|]/)
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.slice(0, 2).join(' · ') || tagline;
}

const WEAPON_BASE_LOCALE: Record<WeaponId, { fr?: LocalizedWeaponBase; en: LocalizedWeaponBase }> = {
  lance: {
    fr: {
      shortName: 'Lance',
      title: 'Aiguille perforante',
      description: 'Tire des aiguilles droites qui percent plusieurs cibles en ligne.',
    },
    en: {
      shortName: 'Lance',
      title: 'Piercing Needle',
      description: 'Fires crisp straight needles that pierce multiple enemies in a line.',
    },
  },
  laser: {
    fr: {
      shortName: 'Laser',
      title: 'Rayon instantané',
      description: 'Projette un rayon net qui traverse instantanément toute une colonne.',
    },
    en: {
      shortName: 'Laser',
      title: 'Collimated Beam',
      description: 'Projects a razor beam that instantly slices across a whole enemy line.',
    },
  },
  orbit: {
    fr: {
      shortName: 'Orbites',
      title: 'Lames rotatives',
      description: 'Des cristaux gravitent autour de vous et traversent la foule sans recul.',
    },
    en: {
      shortName: 'Orbit',
      title: 'Rotating Blades',
      description: 'Polyhedra orbit your core, slicing cleanly through threats without knockback.',
    },
  },
  familiar: {
    fr: {
      shortName: 'Drones',
      title: 'Sentinelles autonomes',
      description: 'Des drones orbitaux verrouillent chacun une cible distincte et tirent en continu.',
    },
    en: {
      shortName: 'Drones',
      title: 'Autonomous Sentinels',
      description: 'Orbital sentinels each lock onto independent threats and fire relentlessly.',
    },
  },
  disc: {
    fr: {
      shortName: 'Chakram',
      title: 'Disque à ricochets',
      description: 'Scie les rangs ennemis, rebondit sur les piliers et revient sur votre axe.',
    },
    en: {
      shortName: 'Chakram',
      title: 'Ricochet Disc',
      description: 'Carves through ranks, ricochets off angles, and sweeps back to you.',
    },
  },
  arc: {
    fr: {
      shortName: 'Arc',
      title: 'Éclairs en chaîne',
      description: 'Foudre instantanée qui saute de sommet en sommet et étourdit la nuée.',
    },
    en: {
      shortName: 'Arc',
      title: 'Chain Lightning',
      description: 'Instant lightning arcs leap from target to target with a brief stun.',
    },
  },
  quake: {
    fr: {
      shortName: 'Onde',
      title: 'Choc circulaire',
      description: 'Repousse la foule en cercle et fissure son armure (+20% dégâts subis).',
    },
    en: {
      shortName: 'Pulse',
      title: 'Radial Shockwave',
      description: 'Blasts enemies outward in a crisp ring and fractures armor (+20% DMG taken).',
    },
  },
  mortar: {
    fr: {
      shortName: 'Monolithe',
      title: 'Chute de dalles',
      description: 'Fait tomber des blocs massifs du ciel pour écraser les groupes serrés.',
    },
    en: {
      shortName: 'Monolith',
      title: 'Falling Slabs',
      description: 'Drops heavy geometric slabs from above to crush dense clusters.',
    },
  },
  pylon: {
    fr: {
      shortName: 'Pylône',
      title: 'Tourelle d’arcs',
      description: 'Déploie une tourelle qui électrocute la zone et dévie la trajectoire ennemie.',
    },
    en: {
      shortName: 'Pylon',
      title: 'Arc Turret',
      description: 'Plants a geometric turret that shocks foes and funnels waves around it.',
    },
  },
  scythe: {
    fr: {
      shortName: 'Égide',
      title: 'Pointe de diamant',
      description: 'Une pointe de diamant s’allonge en 0,16 s puis balaie 180° en 0,25 s (+14 % taille par niveau).',
    },
    en: {
      shortName: 'Aegis',
      title: 'Diamond Spike',
      description: 'A diamond spike extends rapidly in 0.16 s, then sweeps a 180° arc in 0.25 s (+14% size per level).',
    },
  },
  vortex: {
    fr: {
      shortName: 'Vortex',
      title: 'Puits gravitationnel',
      description: 'Fait graviter les ennemis pendant 4,8 s puis s’effondre en trou de verre durant 1,5 s, avalant les cibles faibles.',
    },
    en: {
      shortName: 'Vortex',
      title: 'Gravity Well',
      description: 'Carries enemies in orbit for 4.8 s, then collapses for 1.5 s, swallowing weak targets and repelling survivors.',
    },
  },
  whip: {
    fr: {
      shortName: 'Fouet',
      title: 'Lame tendue tranchante',
      description: 'Verrouille automatiquement les ennemis proches d’un claquement tendu qui entaille le sol.',
    },
    en: {
      shortName: 'Whip',
      title: 'Razor Tension Lash',
      description: 'Auto-snaps a taut, razor-sharp lash at nearby threats, carving fine slashes into the ground.',
    },
  },
  trail: {
    fr: {
      shortName: 'Sillage',
      title: 'Ruban prismatique',
      description: 'Déploie un ruban origami prismatique dans votre sillage (7,5 s) qui ralentit et tranche ; chaque niveau allonge sa durée et fermer une boucle scelle un polygone.',
    },
    en: {
      shortName: 'Wake',
      title: 'Optical Prism Ribbon',
      description: 'Unfolds an origami prism ribbon in your wake (1 s open, 7.5 s duration) that slows and slices foes; upgrades extend ribbon length and closing a loop seals a polygon.',
    },
  },
  star_boomerang: {
    fr: {
      shortName: 'Shuriken',
      title: 'Étoile météore',
      description: 'Projette des étoiles qui se retournent au premier contact et reviennent jusqu’à 5× plus vite (réarmement 0,2 s).',
    },
    en: {
      shortName: 'Shuriken',
      title: 'Meteor Star',
      description: 'Launches twin stars that turn back on first impact and return at up to 5× speed (0.2 s rearm).',
    },
  },
  tesseract_mines: {
    fr: {
      shortName: 'Mines',
      title: 'Cubes explosifs',
      description: 'Pose des mini-cubes au sol qui s’arment vite et soufflent les vagues.',
    },
    en: {
      shortName: 'Mines',
      title: 'Blast Cubes',
      description: 'Places mines near you. They arm in 0.75 s and spin faster as enemies approach.',
    },
  },
  pendulum: {
    fr: {
      shortName: 'Pendule',
      title: 'Losange & brèche spatiale',
      description: 'Balaye la carte et ouvre une rayure visuelle au sol ; l’Ultime rend la brèche mortelle.',
    },
    en: {
      shortName: 'Pendulum',
      title: 'Sweeping Diamond & Rift',
      description: 'Sweeps across the map with a closing ground scratch; Ultimate turns the breach lethal.',
    },
  },
  diapason: {
    fr: {
      shortName: 'Diapason',
      title: 'Anneaux contagieux',
      description: 'Pose une résonance qui explose à la mort et saute sur les ennemis voisins.',
    },
    en: {
      shortName: 'Diapason',
      title: 'Resonant Rings',
      description: 'Marks foes with harmonic rings that shatter on death and leap to neighbors.',
    },
  },
  guillotine: {
    fr: {
      shortName: 'Guillotine',
      title: 'Arche d’exécution',
      description: 'Verrouille un secteur sous une arche d’obsidienne puis tranche net l’axe.',
    },
    en: {
      shortName: 'Guillotine',
      title: 'Execution Arch',
      description: 'Locks a grid sector beneath an obsidian frame and slams a slicing blade.',
    },
  },
  minkowski: {
    fr: {
      shortName: 'Miroirs',
      title: 'Clones diffractés',
      description: 'Invoque des doubles autonomes (+1 max/niv, -10% vit/PV, -20% dégâts) qui restent actifs à toute distance.',
    },
    en: {
      shortName: 'Mirrors',
      title: 'Diffracted Clones',
      description: 'Summons autonomous clones (+1 max/lv, -10% spd/HP, -20% dmg) that remain active at any distance.',
    },
  },
  prism_array: {
    fr: {
      shortName: 'Prisme',
      title: 'Prisme Céleste',
      description: 'Descend en 1 s, traque vite sa cible pendant 2 s puis la suit 2× plus lentement durant son rayon Bifröst (1,1 s), laissant une marque 4 s.',
    },
    en: {
      shortName: 'Prism',
      title: 'Celestial Prism',
      description: 'Descends in 1 s, tracks rapidly for 2 s, then follows at half speed during its 1.1 s Bifrost beam, leaving a 4 s mark.',
    },
  },
  hyperfold: {
    fr: {
      shortName: 'Focus 4D',
      title: 'Focus 4D',
      description: 'Matérialise 6 octaèdres tronqués autour du joueur en 1 s (+1 par niveau) qui fusent dans toutes les directions, traquent et pulvérisent les formes proches.',
    },
    en: {
      shortName: 'Focus 4D',
      title: 'Focus 4D',
      description: 'Materializes 6 truncated octahedra around the player in 1 s (+1 per level) that surge in all directions, homing and obliterating nearby shapes.',
    },
  },
  solar_beam: {
    fr: {
      shortName: 'Solaire',
      title: 'Concentration solaire',
      description: 'Ancré dans l’espace, crée un trou de lumière jaune-orange qui accumule l’énergie en 2 s puis libère un faisceau solaire violent pendant 3 s avec ondes de choc et embrasement du sol (recharge 10 s).',
    },
    en: {
      shortName: 'Solar',
      title: 'Solar Concentration',
      description: 'Fixed in space, opens a blazing yellow-orange solar aperture gathering energy over 2s before unleashing a violent 3s beam with shockwaves and ground burns (10s CD).',
    },
  },
  kaleideod: {
    fr: {
      shortName: 'KaléideoD',
      title: 'KaléideoD',
      description: '13 à 15 fragments de verre brisé instables tombant du ciel et se téléportant fréquemment, tirant des rayons prismatiques changeant de cible à chaque tir pendant 5 s (ralentit avec récupération 1 s, +18 % DÉG & -0,22 s recharge/niv).',
    },
    en: {
      shortName: 'KaleideoD',
      title: 'KaleideoD',
      description: '13 to 15 unstable broken-glass shards plunging from the sky and blinking erratically, firing chromatic prism beams that switch targets every shot for 5s (slows with 1s recovery, +18% DMG & -0.22s CD/lv).',
    },
  },
  barrier_3d: {
    fr: {
      shortName: 'Barrière 3D',
      title: 'Rempart Polygonal',
      description: 'Fait surgir du sol de fines parois prismatiques translucides (100 PV + 100 PV/niv., brisables en éclats) orientées face à la menace (1 s d’émergence, 5 s à 10 s de maintien), bloquant les ennemis, infligeant de légers dégâts au contact et faisant ricocher les projectiles. Recharge après disparition.',
    },
    en: {
      shortName: '3D Barrier',
      title: 'Polygonal Rampart',
      description: 'Raises thin translucent prism walls out of the floor facing threats (100 HP + 100 HP/lv, shatterable into shards; 1 s rise, 5–10 s hold), physically blocking paths, dealing light contact damage, and ricocheting projectiles. Cooldown starts once walls vanish.',
    },
  },
  cube_volley: {
    fr: {
      shortName: 'Salve Cubique',
      title: 'Arc de cubes blancs',
      description: 'Tire 3 petits cubes blancs en arc de cercle qui se brisent au premier contact (0 perforation, sans explosion). Gagne +1 cube tous les 2 rangs et augmente la cadence.',
    },
    en: {
      shortName: 'Cubic Volley',
      title: 'White Cube Arc',
      description: 'Fires 3 small white cubes in a sweeping arc that shatter on first hit (no pierce or blast). Adds +1 cube every 2 ranks and speeds up cadence.',
    },
  },
};

const VARIANT_LOCALE: Record<WeaponVariantId, { fr: RawBranchText; en: RawBranchText }> = {
  lance_var_velocity: {
    fr: { name: 'Vecteur Rapide', tagline: '+28% vitesse · +2 perce', description: 'Accélère la lance et traverse plus de rangs.' },
    en: { name: 'High-Velocity Vector', tagline: '+28% speed · +2 pierce', description: 'Accelerates needle flight to punch deeper through lines.' },
  },
  lance_var_volley: {
    fr: { name: 'Prisme en Éventail', tagline: '+1 aiguille · +18% cadence', description: 'Ouvre un éventail angulaire pour couvrir les flancs.' },
    en: { name: 'Prism Fan', tagline: '+1 needle · +18% cadence', description: 'Widens your volley into an angular fan across flanks.' },
  },
  laser_var_sweep: {
    fr: { name: 'Balayage Diffracté', tagline: '+1 rayon · +15% cadence', description: 'Divise le faisceau optique pour nettoyer plus large.' },
    en: { name: 'Diffraction Sweep', tagline: '+1 beam · +15% cadence', description: 'Splits the optical array for wider rapid crowd clearing.' },
  },
  laser_var_focus: {
    fr: { name: 'Focale Haute Énergie', tagline: 'Largeur ×1,4 · +22% dégâts', description: 'Compresse le flux en rayons épais anti-colosses.' },
    en: { name: 'High-Energy Focus', tagline: 'Width ×1.4 · +22% damage', description: 'Compresses optical flux into heavy piercing rays.' },
  },
  orbit_var_bastion: {
    fr: { name: 'Anneau Bastion', tagline: '+1 satellite · +14% taille · +12% rayon · +22% dégâts', description: 'Renforce l’anneau avec un satellite plus large et des coupes traversantes plus rapides.' },
    en: { name: 'Bastion Ring', tagline: '+1 satellite · +14% size · +12% reach · +22% damage', description: 'Reinforces the ring with an extra wider satellite and faster pass-through slices.' },
  },
  orbit_var_slingshot: {
    fr: { name: 'Fronde Cinétique', tagline: '+36% vitesse · +8% rayon · +20% dégâts', description: 'Accélère la rotation et étend le balayage orbital pour trancher les vagues sans recul.' },
    en: { name: 'Kinetic Slingshot', tagline: '+36% speed · +8% reach · +20% damage', description: 'Spins satellites faster along a wider orbit to slice cleanly through approaching waves.' },
  },
  familiar_var_swarm: {
    fr: { name: 'Escadrille Légère', tagline: '+1 drone · +20% cadence', description: 'Ajoute un drone agile pour arroser le secteur.' },
    en: { name: 'Light Squadron', tagline: '+1 drone · +20% cadence', description: 'Adds an agile sentinel firing rapid continuous bursts.' },
  },
  familiar_var_artillery: {
    fr: { name: 'Noyau Explosif', tagline: '+28% dégâts · Impact de zone', description: 'Charge les tirs d’obus qui soufflent les grappes.' },
    en: { name: 'Explosive Core', tagline: '+28% damage · Blast splash', description: 'Equips sentinels with heavy shells that burst on impact.' },
  },
  familiar_var_tether: {
    fr: { name: 'Liens Lasers', tagline: 'Rayons tranchants · +15% portée', description: 'Tend des faisceaux actifs entre vos drones.' },
    en: { name: 'Laser Tethers', tagline: 'Active beams · +15% range', description: 'Links sentinels with slicing energy filaments.' },
  },
  disc_var_orbit: {
    fr: { name: 'Courbe Retour', tagline: '+25% taille · Orbe large', description: 'Agrandit la lame et élargit son arc de retour.' },
    en: { name: 'Return Arc', tagline: '+25% size · Wide sweep', description: 'Enlarges the blade and widens its returning parabola.' },
  },
  disc_var_shatter: {
    fr: { name: 'Rebond Fractal', tagline: '+2 rebonds · +20% vitesse', description: 'Multiplie les ricochets secs dans la foule.' },
    en: { name: 'Fractal Ricochet', tagline: '+2 bounces · +20% speed', description: 'Multiplies sharp angular ricochets inside enemy packs.' },
  },
  arc_var_chain: {
    fr: { name: 'Haute Tension', tagline: '+2 sauts · +15% portée', description: 'Allonge les arcs pour traverser toute une vague.' },
    en: { name: 'High Voltage', tagline: '+2 jumps · +15% range', description: 'Extends chain arcs to jump through an entire wave.' },
  },
  arc_var_polar: {
    fr: { name: 'Champ Aimanté', tagline: '+18% dégâts · Attire les cibles', description: 'Regroupe les ennemis électrocutés en un point.' },
    en: { name: 'Magnetic Polarity', tagline: '+18% damage · Clusters foes', description: 'Pulls shocked enemies toward one another before impact.' },
  },
  arc_var_web: {
    fr: { name: 'Toile Statique', tagline: 'Fils au sol · -25% vitesse', description: 'Laisse de courts câbles électriques ralentissants.' },
    en: { name: 'Static Web', tagline: 'Floor wires · -25% speed', description: 'Leaves taut floor wires that shock and slow chasers.' },
  },
  quake_var_compress: {
    fr: { name: 'Noyau Sismique', tagline: '+15% rayon · Fissure +', description: 'Élargit le choc et fragilise davantage les armures.' },
    en: { name: 'Seismic Core', tagline: '+15% radius · Deeper fracture', description: 'Widens the ring and amplifies armor fracture.' },
  },
  quake_var_mantle: {
    fr: { name: 'Onde Résonante', tagline: '-12% recharge · Double réplique', description: 'Enchaîne plus vite avec une secousse secondaire.' },
    en: { name: 'Resonant Mantle', tagline: '-12% cooldown · Aftershock', description: 'Cycles faster and triggers a concentric aftershock.' },
  },
  mortar_var_quarry: {
    fr: { name: 'Carrière Rapide', tagline: '-12% recharge · -15% taille', description: 'Fait chuter un monolithe plus compact avec une recharge accélérée.' },
    en: { name: 'Quick Quarry', tagline: '-12% cooldown · -15% size', description: 'Drops a tighter, more compact monolith on a shorter cooldown.' },
  },
  mortar_var_colossus: {
    fr: { name: 'Dalle Colossale', tagline: '+28% zone · +25% dégâts', description: 'Alourdit l’impact pour écraser une zone bien plus large.' },
    en: { name: 'Colossal Slab', tagline: '+28% area · +25% damage', description: 'Drops heavier blocks crushing a vastly wider sector.' },
  },
  pylon_var_gravity: {
    fr: { name: 'Ancre Gravitaire', tagline: '+20% rayon · Attraction centrale', description: 'Transforme le pylône en puits qui retient la nuée.' },
    en: { name: 'Gravity Anchor', tagline: '+20% radius · Inward pull', description: 'Turns each pylon into a gravity well trapping foes inside.' },
  },
  pylon_var_network: {
    fr: { name: 'Réseau de Tours', tagline: '+1 pylône · Arcs +25% rapides', description: 'Déploie plusieurs pylônes reliés sur un large périmètre.' },
    en: { name: 'Network Spire', tagline: '+1 pylon · +25% arc rate', description: 'Sustains simultaneous pylons firing faster geodesic arcs.' },
  },
  scythe_var_bulwark: {
    fr: { name: 'Rempart Large', tagline: '+25% largeur · Recul massif', description: 'Élargit l’arc de cristal pour repousser tout un flanc.' },
    en: { name: 'Wide Bulwark', tagline: '+25% arc width · Heavy push', description: 'Broadens the crystal crescent to push back an entire flank.' },
  },
  scythe_var_crest: {
    fr: { name: 'Arête Tranchante', tagline: '+24% dégâts · Brise-armure', description: 'Affûte la lame pour fendre les unités blindées.' },
    en: { name: 'Razor Crest', tagline: '+24% damage · Armor shred', description: 'Sharpens the crescent edge to fracture heavy armor.' },
  },
  vortex_var_horizon: {
    fr: { name: 'Horizon Étendu', tagline: '+22% rayon · +1,2 s durée', description: 'Capture des vagues plus lointaines dans le puits.' },
    en: { name: 'Event Horizon', tagline: '+22% radius · +1.2s duration', description: 'Expands gravitational capture across a wider sector.' },
  },
  vortex_var_fold: {
    fr: { name: 'Pli Spatial', tagline: '-18% recharge · +25% implosion', description: 'Compresse l’espace pour enchaîner des implosions sèches.' },
    en: { name: 'Spatial Fold', tagline: '-18% cooldown · +25% blast', description: 'Compresses recovery so singularities erupt harder and sooner.' },
  },
  whip_var_crimson: {
    fr: { name: 'Corde Sanguine', tagline: '+26% dégâts · +18% largeur', description: 'Épaissit le ruban pour trancher net les paquets serrés.' },
    en: { name: 'Crimson Cord', tagline: '+26% damage · +18% width', description: 'Thickens the energy ribbon to cleave dense packs.' },
  },
  whip_var_cyclone: {
    fr: { name: 'Rafale Croisée', tagline: '+24% cadence · +15% portée', description: 'Accélère les claquements autour du Tesseract.' },
    en: { name: 'Cross Gale', tagline: '+24% cadence · +15% range', description: 'Speeds up snap frequency across wider angles.' },
  },
  trail_var_scorch: {
    fr: { name: 'Ruban Long', tagline: '+35% longueur · +28% dégâts', description: 'Allonge nettement vos rubans prismatiques pour verrouiller toute une vague.' },
    en: { name: 'Long Ribbon', tagline: '+35% length · +28% damage', description: 'Greatly extends prism ribbon length to lock down and cleave pursuit lanes.' },
  },
  trail_var_ribbon: {
    fr: { name: 'Double Ruban', tagline: '+20% cadence · +22% dégâts', description: 'Pose deux rubans parallèles plus denses en mouvement.' },
    en: { name: 'Twin Ribbon', tagline: '+20% cadence · +22% damage', description: 'Lays denser parallel ribbons as you weave.' },
  },
  boomerang_var_split: {
    fr: { name: 'Étoile Multiple', tagline: '+1 shuriken · Retour +18%', description: 'Lance une étoile de plus pour balayer plus large.' },
    en: { name: 'Split Star', tagline: '+1 shuriken · +18% return speed', description: 'Throws an extra star to sweep a broader sector.' },
  },
  boomerang_var_nova: {
    fr: { name: 'Astre Lourd', tagline: '+28% taille · +25% retour', description: 'Grossit l’étoile pour écraser la foule au retour.' },
    en: { name: 'Heavy Star', tagline: '+28% size · +25% return DMG', description: 'Enlarges the star to crush packs along the return arc.' },
  },
  mine_var_saturation: {
    fr: { name: 'Champ Dense', tagline: '+1 mine · Armement 0,25 s', description: 'Sème plus de cubes armés quasi instantanément.' },
    en: { name: 'Dense Field', tagline: '+1 mine · 0.25s arming', description: 'Drops more blast cubes that arm nearly immediately.' },
  },
  mine_var_singularity: {
    fr: { name: 'Charge Gravitaire', tagline: '+20% rayon · Aspire avant choc', description: 'Attire les ennemis proches juste avant la détonation.' },
    en: { name: 'Gravity Charge', tagline: '+20% radius · Pre-blast pull', description: 'Draws nearby threats inward right before detonation.' },
  },
  pendulum_var_joint: {
    fr: { name: 'Chaîne Articulée', tagline: '+22% balancier · +15% portée', description: 'Allonge le couloir de coupe et accélère la chaîne.' },
    en: { name: 'Articulated Chain', tagline: '+22% swing speed · +15% reach', description: 'Extends the sweep corridor and speeds up the chain.' },
  },
  pendulum_var_plummet: {
    fr: { name: 'Masse de Basalte', tagline: '+28% dégâts · Recul massif', description: 'Alourdit le losange pour projeter et broyer les vagues.' },
    en: { name: 'Basalt Weight', tagline: '+28% damage · Heavy knockback', description: 'Adds immense stone mass to smash and fling waves.' },
  },
  pendulum_var_triad: {
    fr: { name: 'Triple Balancier', tagline: '+1 pendule · Rotation +', description: 'Déploie un balancier supplémentaire synchronisé.' },
    en: { name: 'Triple Balance', tagline: '+1 pendulum · Faster cycle', description: 'Adds an extra synchronized pendulum arc.' },
  },
  diapason_var_overtone: {
    fr: { name: 'Cascade Harmonique', tagline: '+1 saut · +20% rayon', description: 'Fait sauter l’onde de rupture plus loin dans la nuée.' },
    en: { name: 'Overtone Cascade', tagline: '+1 jump · +20% radius', description: 'Propagates harmonic ruptures further across packs.' },
  },
  diapason_var_null: {
    fr: { name: 'Cadence Nulle', tagline: '-30% vitesse · +1 cible', description: 'Ralentit chaque hôte marqué et pose un anneau de plus.' },
    en: { name: 'Null Cadence', tagline: '-30% slow · +1 marked target', description: 'Dampens enemy speed on every pulse and marks one extra host.' },
  },
  guillotine_var_frame: {
    fr: { name: 'Cadre Large', tagline: '+22% zone · Coupe +18% rapide', description: 'Élargit l’arche d’obsidienne et accélère la lame.' },
    en: { name: 'Wide Frame', tagline: '+22% area · +18% faster drop', description: 'Widens the execution arch and snaps the blade faster.' },
  },
  guillotine_var_verdict: {
    fr: { name: 'Coupe Chirurgicale', tagline: '+30% centre · Brise-armure', description: 'Concentre la lame sur l’axe pour fendre les élites.' },
    en: { name: 'Surgical Verdict', tagline: '+30% center DMG · Armor shred', description: 'Focuses blade power along the core axis to split elites.' },
  },
  minkowski_var_trail: {
    fr: { name: 'Essaim Miroir', tagline: 'Invocation rapide · +22% aggro', description: 'Invoque vos doubles plus vite pour capter la foule.' },
    en: { name: 'Mirror Swarm', tagline: 'Fast summon · +22% taunt', description: 'Spawns doubles faster to pull agro off your core.' },
  },
  minkowski_var_paradox: {
    fr: { name: 'Paradoxe Instable', tagline: '+28% dégâts · Explosions +', description: 'Surcharge les tirs et l’explosion finale des clones.' },
    en: { name: 'Unstable Paradox', tagline: '+28% clone DMG · Heavy bursts', description: 'Overcharges double shots and death detonations.' },
  },
  prism_var_network: {
    fr: { name: 'Réseau Spectral', tagline: '+1 prisme · Relais entre prismes', description: 'Ajoute un octaèdre et relaie les faisceaux réfractés d’un prisme à l’autre.' },
    en: { name: 'Spectral Network', tagline: '+1 prism · Prism-to-prism relay', description: 'Deploys an extra prism and relays refracted beams across the lattice.' },
  },
  prism_var_lens: {
    fr: { name: 'Lentille Focale', tagline: 'Verrouille Boss/Élites · +35% crit', description: 'Concentre la réfraction optique sur les colosses et élites.' },
    en: { name: 'Focal Lens', tagline: 'Locks Boss/Elites · +35% crit', description: 'Focuses refracted rays onto heavy elites and bosses with +35% crit.' },
  },
  focus_var_resonance: {
    fr: { name: 'Résonance Octaédrique', tagline: '+25% vitesse · Onde de choc polygonale', description: 'Accélère les octaèdres tronqués et déclenche des ondes de choc dévastatrices à l’impact.' },
    en: { name: 'Octahedral Resonance', tagline: '+25% speed · Polygonal shockwave', description: 'Accelerates truncated octahedra and triggers destructive shockwaves on impact.' },
  },
  focus_var_prism: {
    fr: { name: 'Focalisation Solaire', tagline: '+35% rayon d’explosion · Implosion thermique', description: 'Amplifie la masse géométrique des octaèdres, élargissant considérablement le souffle thermique.' },
    en: { name: 'Solar Focus', tagline: '+35% blast radius · Thermal implosion', description: 'Amplifies the geometric mass of octahedra, greatly widening thermal detonation radius.' },
  },
  hyperfold_var_press: {
    fr: { name: 'Presse Orthogonale', tagline: 'Double pli X+Z · Écrasement lourd', description: 'Claque deux paires de plans orthogonaux pour comprimer toute une zone.' },
    en: { name: 'Orthogonal Press', tagline: 'Dual X+Z fold · Heavy crush', description: 'Claps orthogonal planes on both X and Z axes simultaneously.' },
  },
  hyperfold_var_origami: {
    fr: { name: 'Pliage en Cascade', tagline: 'Élimination réduit la recharge · Pli adjacent', description: 'Chaque élimination accélère la recharge et déclenche un pli voisin.' },
    en: { name: 'Cascade Fold', tagline: 'Kill refunds CD · Adjacent fold', description: 'Crush kills refund cooldown and chain an adjacent spatial fold.' },
  },
  solar_beam_var_focal: {
    fr: { name: 'Focale Double', tagline: '+35% largeur · Faisceaux convergents', description: 'Dédouble l’ouverture optique pour balayer une zone thermique plus large avec une convergence amplifiée.' },
    en: { name: 'Dual Focal Lens', tagline: '+35% width · Converging beams', description: 'Splits optical aperture to sweep a broader thermal corridor with amplified focal convergence.' },
  },
  solar_beam_var_corona: {
    fr: { name: 'Éruption Coronaire', tagline: 'Sol en fusion 4,5 s · Novae à l’élimination', description: 'Le rayon laisse une traînée de roche en fusion pendant 4,5 s et les ennemis calcinés explosent en novae solaires.' },
    en: { name: 'Coronal Blast', tagline: 'Molten ground for 4.5s · Novae on kill', description: 'The solar beam sears persistent molten magma ground for 4.5s and incinerated targets detonate in solar novae.' },
  },
  kaleideod_var_prism_chime: {
    fr: { name: 'Diapason Réfractif', tagline: '+2 ricochets · Dérèglement en chaîne', description: 'Les faisceaux aiguilles ricochent entre les ennemis, propageant le dérèglement harmonique à travers toute la nuée.' },
    en: { name: 'Refractive Chime', tagline: '+2 ricochets · Chained disruption', description: 'Needle laser beams ricochet across enemy clusters, cascading harmonic disruption across the entire swarm.' },
  },
  kaleideod_var_fractal_phase: {
    fr: { name: 'Déphasage Fractal', tagline: 'Téléportation aérienne fréquente · Flashs de distorsion', description: 'Les plaques se repositionnent agressivement toutes les 1,2 s au-dessus des grappes ennemies en émettant des ondes de choc.' },
    en: { name: 'Fractal Phasing', tagline: 'Frequent aerial teleport · Distortion shockwaves', description: 'Glass plates aggressively phase-teleport every 1.2s above dense clusters, releasing chromatic distortion shockwaves.' },
  },
  barrier_var_citadel: {
    fr: { name: 'Rempart Continu', tagline: '+1 segment · +35% PV mur · +25% éruption', description: 'Soude toujours les pans en un long mur incurvé massif face aux ennemis avec paroi plus haute, +35% PV et dégâts accrus.' },
    en: { name: 'Contiguous Bastion', tagline: '+1 segment · +35% wall HP · +25% eruption', description: 'Joins segments into one taller curved fortress wall facing foes with +35% wall HP and heavier emergence damage.' },
  },
  barrier_var_perimeter: {
    fr: { name: 'Enceinte Dispersée', tagline: '+1 segment · Flancs multiples · -22% recharge', description: 'Déploie plusieurs murs distincts tout autour de l’arène pour forcer les vagues à contourner et accélère les ricochets.' },
    en: { name: 'Dispersed Perimeter', tagline: '+1 segment · Multi-flank walls · -22% cooldown', description: 'Spreads separate barriers around multiple flanks to force detours and accelerates ricochets.' },
  },
  cube_var_choke: {
    fr: { name: 'Cône Serré', tagline: 'Cône 0,62× · +18% vitesse · +22% dégâts', description: 'Resserre l’angle de tir pour concentrer l’impact des cubes avec plus de vitesse et de puissance.' },
    en: { name: 'Tight Choke', tagline: '0.62× cone · +18% speed · +22% damage', description: 'Narrows the burst cone to concentrate cube hits at higher projectile velocity.' },
  },
  cube_var_fan: {
    fr: { name: 'Éventail Large', tagline: '+1 cube · Arc 1,28× · +16% cadence', description: 'Ajoute un cube à chaque éventail et accélère la cadence pour couvrir davantage d’espace.' },
    en: { name: 'Wide Fan', tagline: '+1 cube · 1.28× arc · +16% cadence', description: 'Adds an extra cube to each arc fan and speeds up trigger cadence.' },
  },
};

const ULTIMATE_LOCALE: Record<UltimateVariantId, { fr: RawBranchText; en: RawBranchText }> = {
  lance_hypersonic: {
    fr: { name: 'Lance Hypersonique', tagline: 'Perce infini · Onde à l’élimination · -18% largeur', description: 'Aiguille fine traversant toute la vague avec une onde à chaque élimination.' },
    en: { name: 'Hypersonic Lance', tagline: 'Infinite pierce · Kill wave · -18% width', description: 'Razor-thin lance slicing through infinite ranks and bursting on kills.' },
  },
  lance_fan: {
    fr: { name: 'Harpon Ricochet', tagline: 'Salve de 5 · 2 ricochets · -22% largeur', description: 'Tire 5 lances plus fines qui rebondissent d’une cible à l’autre.' },
    en: { name: 'Ricochet Harpoon', tagline: '5 lances · 2 bounces · -22% width', description: 'Fires 5 slimmer lances that ricochet cleanly between targets.' },
  },
  lance_detonate: {
    fr: { name: 'Lance Implosion', tagline: 'Onde prismatique à l’impact', description: 'Chaque perforation déclenche une onde sur le groupe touché.' },
    en: { name: 'Implosion Lance', tagline: 'Prismatic burst on hit', description: 'Every hit detonates a tight prismatic blast on clustered foes.' },
  },
  laser_sweep: {
    fr: { name: 'Croix Solaire', tagline: '4–5 rayons solaires 360° à haute cadence', description: 'Quatre à cinq faisceaux solaires larges balayent continuellement autour du Tesseract.' },
    en: { name: 'Rotating Solar Cross', tagline: '4–5 high-cadence 360° solar beams', description: 'Four to five wide solar rays sweep relentlessly around your tesseract.' },
  },
  laser_focus: {
    fr: { name: 'Convergence Focale', tagline: '2 méga-rayons ×3,2 + anneaux de choc', description: 'Concentre la puissance en 2 faisceaux massifs qui déclenchent des ondes sur chaque cible percée.' },
    en: { name: 'Focal Convergence', tagline: 'Twin ×3.2 mega-beams + shock rings', description: 'Concentrates full output into 2 massive beams detonating shock rings on every pierced foe.' },
  },
  laser_mirror: {
    fr: { name: 'Réseau Miroir', tagline: '×2 réfraction · Reflets prismatiques', description: 'Chaque ennemi traversé réfracte 2 sous-rayons sur les cibles voisines.' },
    en: { name: 'Mirror Lattice', tagline: '×2 refraction · Prismatic splits', description: 'Each pierced enemy splits the ray into 2 refracted beams onto nearby threats.' },
  },
  laser_overbeam: {
    fr: { name: 'Surcharge Prismatique', tagline: '3 rayons lourds + anneaux d’impact', description: 'Trois rayons surchargés génèrent des ondes le long du faisceau.' },
    en: { name: 'Prismatic Overbeam', tagline: '3 heavy rays + shock rings', description: 'Three overcharged beams trigger shock rings along every hit.' },
  },
  orbit_fortress: {
    fr: { name: 'Forteresse Prismatique', tagline: '2 anneaux liés · Barrière laser · Détruit les tirs', description: 'Crée 2 anneaux contrarotatifs de 3 cristaux reliés au cœur par des conduits laser continus. Les liens coupent tout ennemi qui les traverse (88 % DÉG d’orbite) et vaporisent les orbes et flèches hostiles au contact.' },
    en: { name: 'Prismatic Fortress', tagline: '2 linked rings · Laser fence · Destroys shots', description: 'Creates 2 counter-rotating rings of 3 crystals joined at their core by continuous laser conduits. Crossing foes take 88% orbit DMG while enemy orbs and arrows are vaporized on contact.' },
  },
  orbit_ram: {
    fr: { name: 'Fronde Perforante', tagline: 'Poussées orbitales + ondes au 3e passage', description: 'Les satellites s’élargissent cycliquement à travers la foule sans recul et libèrent une onde tous les 3 impacts.' },
    en: { name: 'Piercing Sling', tagline: 'Surging sweeps + bursts every 3rd hit', description: 'Satellites surge outward slicing straight through packs without knockback, triggering a shock ring every 3rd hit.' },
  },
  orbit_magnet: {
    fr: { name: 'Éclipse Pulsante', tagline: 'Expansion + attraction magnétique', description: 'Les orbites se dilatent puis aspirent ennemis et XP vers vous.' },
    en: { name: 'Pulsing Eclipse', tagline: 'Expanding pulse + XP pull', description: 'Satellites expand then snap inward, pulling foes and liquid.' },
  },
  orbit_halo: {
    fr: { name: 'Halo Météore', tagline: '5 lames rapides + ondes de choc', description: 'Orbite ultra-rapide traversant les cibles sans recul en libérant une onde tous les 3 impacts.' },
    en: { name: 'Meteor Halo', tagline: '5 fast blades + shock bursts', description: 'High-velocity ring slicing cleanly through packs with a pulse every 3rd hit.' },
  },
  familiar_swarm: {
    fr: { name: 'Escadrille 6 Drones', tagline: '6 sentinelles · Doubles salves perforantes', description: 'Six drones rapides arrosent le champ de doubles salves perforantes à haute cadence.' },
    en: { name: 'Drone Squadron', tagline: '6 sentinels · Piercing twin volleys', description: 'Six agile sentinels blanket the arena with rapid piercing dual volleys.' },
  },
  familiar_interceptor: {
    fr: { name: 'Aile Interceptrice', tagline: '5 drones perce ×3', description: 'Cinq drones rapides tirent des fléchettes perforantes.' },
    en: { name: 'Interceptor Wing', tagline: '5 piercing drones', description: 'Five swift sentinels fire triple-piercing needle bolts.' },
  },
  familiar_artillery: {
    fr: { name: 'Prismes Relais', tagline: '4 pods lourds · Dômes explosifs & relais', description: 'Bombardent la foule d’obus à dôme de choc et dupliquent vos lances.' },
    en: { name: 'Relay Prisms', tagline: '4 heavy pods · Shock domes & shot relay', description: 'Armored pods firing shock-dome shells that duplicate passing player lances.' },
  },
  familiar_siege: {
    fr: { name: 'Mortiers de Siège', tagline: '4 pods blindés · Dômes explosifs', description: 'Bombardent les groupes serrés avec de larges ondes de choc.' },
    en: { name: 'Siege Mortar-Pod', tagline: '4 heavy pods · Shock domes', description: 'Four armored pods bombard clusters with wide blast domes.' },
  },
  familiar_tether: {
    fr: { name: 'Lien Symbiotique', tagline: '4 drones · Conduits laser cœur → drones', description: 'Relie le centre du Tesseract aux 4 drones par des conduits laser actifs qui tranchent en continu les ennemis qui les croisent (92 % DÉG).' },
    en: { name: 'Symbiotic Tether', tagline: '4 drones · Core-to-drone laser conduits', description: 'Links your Tesseract core to all 4 drones with active laser conduits that continuously slice crossing foes (92% DMG).' },
  },
  familiar_web: {
    fr: { name: 'Toile Prismatique', tagline: '5 drones · Pentagramme laser + 5 rayons centraux', description: 'Relie les 5 drones en pentagramme laser périphérique (128 % DÉG) et à votre Tesseract (108 % DÉG), découpant tout ennemi pris dans la toile.' },
    en: { name: 'Prism Web', tagline: '5 drones · Laser pentagram + 5 core spokes', description: 'Links all 5 drones into a perimeter laser pentagram (128% DMG) plus 5 core spokes to your Tesseract (108% DMG), shredding crossing foes.' },
  },
  disc_boomerang: {
    fr: { name: 'Scie Boomerang', tagline: '2 grands disques en aller-retour', description: 'Deux chakrams tracent une large parabole et reviennent sur vous.' },
    en: { name: 'Boomerang Saws', tagline: '2 giant round-trip blades', description: 'Twin oversized chakrams carve deep arcs and return.' },
  },
  disc_fractal: {
    fr: { name: 'Disque Fractal', tagline: 'Division en mini-lames au rebond', description: 'Chaque ricochet libère des mini-disques dans la mêlée.' },
    en: { name: 'Fractal Disc', tagline: 'Splits into mini-blades on bounce', description: 'Every ricochet sheds spinning mini-discs through the crowd.' },
  },
  disc_spin: {
    fr: { name: 'Toupie Vortex', tagline: 'Se fige sur la foule et broie', description: 'Reste en rotation rapide sur le groupe le plus dense.' },
    en: { name: 'Vortex Saw', tagline: 'Locks onto packs & grinds', description: 'Hovers in rapid spin directly atop dense clusters.' },
  },
  arc_storm: {
    fr: { name: 'Orage Résonant', tagline: '12 sauts · Étourdit 0,6 s · Escalade +6%', description: 'Double arc foudroyant qui escalade de +6 % en dégâts à chaque saut.' },
    en: { name: 'Resonant Storm', tagline: '12 jumps · 0.6s stun · +6% ramp', description: 'Twin lightning arcs chaining 12 foes with +6% rising damage per jump.' },
  },
  arc_overdrive: {
    fr: { name: 'Surcharge d’Arc', tagline: 'Triple salve · -25% dégâts & -20% portée', description: 'Trois chaînes rapides plus courtes pour saturer les groupes proches.' },
    en: { name: 'Arc Overdrive', tagline: 'Triple volley · -25% DMG & -20% reach', description: 'Unleashes three faster shorter chains saturating close packs.' },
  },
  arc_skybolt: {
    fr: { name: 'Polarité Magnétique', tagline: 'Entrechoque les cibles chargées', description: 'Projette violemment les ennemis électrocutés les uns contre les autres.' },
    en: { name: 'Magnetic Polarity', tagline: 'Slams charged targets together', description: 'Violently pulls shocked enemies into one another in a blast.' },
  },
  arc_dipole: {
    fr: { name: 'Écrasement Dipôle', tagline: 'Implosion + dôme de choc ×1,6', description: 'Compresse les grappes polarisées dans une déflagration électrique.' },
    en: { name: 'Dipole Crush', tagline: 'Implosion + shock dome ×1.6', description: 'Collapses polarized clusters and emits a sharp shock dome.' },
  },
  arc_cage: {
    fr: { name: 'Cage Tesla', tagline: 'Câbles persistants entre cibles', description: 'Laisse des fils tendus qui électrocutent et freinent les passages.' },
    en: { name: 'Tesla Cage', tagline: 'Persistent electric wires', description: 'Leaves taut electrified filaments zapping all passersby.' },
  },
  arc_lattice: {
    fr: { name: 'Treillis Électrique', tagline: 'Polygone Tesla · Impulsions 2,4 s', description: 'Tisse un treillis multi-fils qui enferme et pulse le secteur.' },
    en: { name: 'Lattice Grid', tagline: 'Closed Tesla polygon · 2.4s', description: 'Weaves an electrified polygon trapping and pulsing foes.' },
  },
  quake_triple: {
    fr: { name: 'Implosion Sismique', tagline: 'Attraction + étourdissement 0,8 s + double dôme 3D', description: 'Attire la vague, étourdit les survivants et écrase les boss sous un double dôme 3D.' },
    en: { name: 'Seismic Implosion', tagline: 'Pull-in + 0.8s stun + twin 3D domes', description: 'Draws the pack tight, stuns for 0.8s, and crushes bosses with twin 3D domes.' },
  },
  quake_collapse: {
    fr: { name: 'Effondrement Tectonique', tagline: 'Étau brutal · étourdissement 0,8 s · +45% boss', description: 'Écrase la nuée vers le centre avec bonus contre les colosses.' },
    en: { name: 'Tectonic Collapse', tagline: 'Inward slam · 0.8s stun · +45% boss', description: 'Crushes targets inward with amplified anti-colossus impact.' },
  },
  quake_echo: {
    fr: { name: 'Onde Réverbérante', tagline: 'Répliques sur élites et colosses', description: 'Chaque unité lourde touchée émet une seconde secousse sismique.' },
    en: { name: 'Reverberating Pulse', tagline: 'Aftershocks on heavy units', description: 'Every elite or colossus hit emits a secondary tremor.' },
  },
  quake_gravity: {
    fr: { name: 'Pulsation Gravitaire', tagline: 'Champ géant · -55% vitesse + répliques', description: 'Écrase la vitesse ennemie sur une zone géante avec ondes gravitaires persistantes.' },
    en: { name: 'Gravitational Pulse', tagline: 'Giant field · -55% slow + gravity waves', description: 'Crushes movement across a huge radius with persistent gravity waves.' },
  },
  mortar_rain: {
    fr: { name: 'Domino Sismique', tagline: '3 monolithes en cascade · Ondes chaînées', description: 'Fait pleuvoir 3 monolithes rapides en rafale qui écrasent toute la vague.' },
    en: { name: 'Seismic Domino', tagline: '3 cascading monoliths · Chained blasts', description: 'Drops 3 rapid monoliths in tight sequence with chained seismic shockwaves.' },
  },
  mortar_barrage: {
    fr: { name: 'Barrage Orbital', tagline: 'Chutes en rafale · Recharge rapide', description: 'Enchaîne des chutes de monolithes ciblées à cadence accélérée.' },
    en: { name: 'Orbital Barrage', tagline: 'Rapid targeted drops', description: 'Chains targeted monolith drops at accelerated cadence.' },
  },
  mortar_titan: {
    fr: { name: 'Météore Titan', tagline: '1 monolithe colossal ×2,4 · Cratère 4,5 s', description: 'Écrase un secteur entier sous un monolithe géant à cratère incandescent persistant.' },
    en: { name: 'Titan Meteor', tagline: '1 colossal monolith ×2.4 · 4.5s crater', description: 'Drops a gigantic monolith leaving a glowing 4.5s persistent crater.' },
  },
  mortar_barricade: {
    fr: { name: 'Bastion Résonant', tagline: 'Pilier 5 s · Bloque tirs + ondes de choc', description: 'Plante un monolithe blindé qui stoppe ennemis et projectiles tout en pulsant des chocs.' },
    en: { name: 'Resonant Bastion', tagline: '5s pillar · Blocks orbs + shock pulses', description: 'Plants a towering monolith obstructing foes and hostile orbs while radiating pulses.' },
  },
  mortar_citadel: {
    fr: { name: 'Rempart Fissuré', tagline: 'Pilier renforcé 7,5 s · Ondes de choc', description: 'Plante un rempart monolithe durable pendant 7,5 s avant de s’enfoncer dans le sol.' },
    en: { name: 'Fractured Bastion', tagline: 'Reinforced 7.5s pillar · Shock pulses', description: 'Plants a durable monolith rampart lasting 7.5 s before sinking through the floor.' },
  },
  pylon_blackhole: {
    fr: { name: 'Trou Noir Géométrique', tagline: 'Aspiration ×2,2 + implosion finale', description: 'Attire fort les ennemis avant d’exploser en fin de cycle.' },
    en: { name: 'Geometric Black Hole', tagline: 'Pull ×2.2 + final blast', description: 'Draws threats tightly inward before detonating on expiry.' },
  },
  pylon_overclock: {
    fr: { name: 'Relais Overclock', tagline: '+45% cadence · Aspire tout l’XP', description: 'Booste votre tir à proximité, soigne et draine le liquide noir.' },
    en: { name: 'Overclock Relay', tagline: '+45% cadence · Vacuums XP', description: 'Boosts fire rate nearby, heals you, and drains sector XP.' },
  },
  pylon_wall: {
    fr: { name: 'Matrice Prismatique', tagline: 'Murs lasers + arcs à 4 sauts', description: 'Relie vos pylônes par des murs lasers tranchants et tire des arcs en chaîne.' },
    en: { name: 'Prismatic Matrix', tagline: 'Laser walls + 4-jump arcs', description: 'Links active pylons with slicing laser barriers while firing cascading 4-jump arcs.' },
  },
  pylon_spire: {
    fr: { name: 'Flèche de Résonance', tagline: '2 flèches · Arcs à 4 sauts', description: 'Déploie deux tours haute fréquence tirant des chaînes étendues.' },
    en: { name: 'Resonance Spire', tagline: 'Twin spires · 4-jump arcs', description: 'Plants twin spires firing cascading 4-jump arcs.' },
  },
  scythe_whirl: {
    fr: { name: 'Orbite Frontale', tagline: 'Balayage 180° · Renvoie les projectiles', description: 'Balaie tout le demi-cercle devant vous avec choc d’arc et renvoie les tirs ennemis.' },
    en: { name: 'Barrier Orbit', tagline: 'Fast 180° sweep · Reflects shots', description: 'Sweeps the frontal semicircle with arc shock and deflects hostile projectiles.' },
  },
  scythe_phantom: {
    fr: { name: 'Égide Boomerang', tagline: 'Double balayage aller-retour boosté', description: 'Tranche à l’aller sur 180° puis revient violemment avec dégâts amplifiés au retour.' },
    en: { name: 'Boomerang Aegis', tagline: 'Amplified double round-trip sweep', description: 'Slashes across 180° and snaps back with amplified return power.' },
  },
  scythe_execute: {
    fr: { name: 'Mur d’Exécution', tagline: 'Achève <30% PV + onde de choc', description: 'Tout ennemi affaibli sous 30% PV éclate en onde circulaire.' },
    en: { name: 'Execution Wall', tagline: 'Executes <30% HP + blast', description: 'Enemies weakened below 30% HP shatter in a shockwave.' },
  },
  scythe_shatter: {
    fr: { name: 'Égide Éclatée', tagline: 'Onde de choc cristalline sur élimination', description: 'Chaque élimination déclenche une onde cristalline locale qui blesse les ennemis proches.' },
    en: { name: 'Shatter Aegis', tagline: 'Crystal shockwave on kill', description: 'Slaying a target triggers a local crystal shockwave that slices nearby survivors.' },
  },
  vortex_binary: {
    fr: { name: 'Singularités Binaires', tagline: '2 trous noirs + rayon de marée', description: 'Deux trous noirs orbitent ensemble reliés par un laser.' },
    en: { name: 'Binary Singularities', tagline: 'Twin black holes + tidal ray', description: 'Two black holes orbit each other linked by a slicing beam.' },
  },
  vortex_supernova: {
    fr: { name: 'Supernova Vorace', tagline: 'Anneaux 0,7 s · Dévore tirs → nova 3D', description: 'Pulse des ondes gravitaires tout en absorbant tirs et ennemis avant une supernova 3D.' },
    en: { name: 'Voracious Supernova', tagline: '0.7s pulse rings · Absorbs shots → 3D nova', description: 'Radiates shock rings while devouring shots and foes before a massive 3D supernova.' },
  },
  vortex_wormhole: {
    fr: { name: 'Catapulte Trou de Ver', tagline: '2 portails liés · Chocs de zone', description: 'Aspire par un portail et catapulte les cibles par le second dans une déflagration de zone.' },
    en: { name: 'Wormhole Catapult', tagline: '2 linked portals · Explosive slam AoE', description: 'Sucks enemies into one rift and hurls them out the linked portal in shockwave crashes.' },
  },
  vortex_hawking: {
    fr: { name: 'Nova de Hawking', tagline: 'Anneaux toutes les 0,7 s · ×1,8 zone', description: 'Pulse des ondes tranchantes en continu avant une implosion géante.' },
    en: { name: 'Hawking Nova', tagline: '0.7s pulse rings · ×1.8 radius', description: 'Radiates sharp shock rings continuously before a huge blast.' },
  },
  whip_blood: {
    fr: { name: 'Fouet Écarlate', tagline: 'Double cible · +2 PV sur foule', description: 'Tranche deux groupes proches simultanément avec critiques boostés et vol de vie.' },
    en: { name: 'Crimson Whip', tagline: 'Dual target · Crowd lifesteal', description: 'Snaps two nearby clusters simultaneously with boosted crits & healing.' },
  },
  whip_tempest: {
    fr: { name: 'Fouet Tempête', tagline: '4 axes +/× rapides + anneau cyclonique', description: 'Enchaîne des entailles en croix 360° à haute cadence avec une onde circulaire.' },
    en: { name: 'Tempest Whip', tagline: 'Fast 4-axis cross + cyclone ring', description: 'Cycles rapid razor lashes across all four quadrants with a pulsing cyclone ring.' },
  },
  whip_fracture: {
    fr: { name: 'Fouet Faille', tagline: '+28% portée · Entaille brûlante', description: 'Grave au sol une fine faille lumineuse persistante qui brûle et ralentit.' },
    en: { name: 'Fracture Whip', tagline: '+28% reach · Searing gash', description: 'Carves a persistent glowing fissure across the arena floor.' },
  },
  trail_inferno: {
    fr: { name: 'Cage Cristalline', tagline: 'Mur 2,5 s · Attraction & implosion', description: 'Fermer une boucle érige un mur prismatique qui attire les ennemis au centre avant d’imploser.' },
    en: { name: 'Crystal Cage', tagline: '2.5s prism wall · Pull & implosion', description: 'Closing a loop erects translucent prism walls that trap and pull enemies inward before imploding.' },
  },
  trail_detonate: {
    fr: { name: 'Fouet de Tension', tagline: 'Claquement au virage & Shift', description: 'Virage serré ou Shift : les rubans claquent vers vous et fauchent les ennemis traversés.' },
    en: { name: 'Tension Snap', tagline: 'Sharp-turn & Shift lash snap', description: 'Sharp turns or Shift snap trailing ribbons inward, slicing and pulling enemies along the sweep.' },
  },
  trail_mirror: {
    fr: { name: 'Tissage Symétrique', tagline: 'Double ruban croisé · Nœuds explosifs', description: 'Tisse deux rubans en miroir dont chaque croisement éclate et scelle un losange.' },
    en: { name: 'Symmetric Weave', tagline: 'Counter-weaving ribbons · Snap nodes', description: 'Weaves dual mirrored ribbons that burst at every crossing and seal luminous diamonds.' },
  },
  boomerang_prism: {
    fr: { name: 'Prisme Stellaire', tagline: 'Se divise en 3 étoiles au retour', description: 'À portée max, l’étoile se scinde en 3 lames qui balayent tout.' },
    en: { name: 'Stellar Prism', tagline: 'Splits into 3 returning stars', description: 'At apex distance, splits into 3 blades sweeping back.' },
  },
  boomerang_orbit: {
    fr: { name: 'Danse Orbitale', tagline: '3 rotations sur la foule avant retour', description: 'Pilonne les groupes denses en orbite avant de revenir vers vous.' },
    en: { name: 'Orbital Dance', tagline: '3 spins in pack before return', description: 'Orbits dense waves three times before snapping back.' },
  },
  boomerang_stellar: {
    fr: { name: 'Super-Étoile', tagline: '+85% taille · +70% dégâts', description: 'Un astre massif d’énergie pure qui repousse et pulvérise tout.' },
    en: { name: 'Super-Star', tagline: '+85% size · +70% damage', description: 'A massive star core that knocks back and crushes everything.' },
  },
  mine_cluster: {
    fr: { name: 'Mines à Grappes', tagline: '5 sous-mines · Chaîne d’éclairs', description: 'Sème 5 mines qui déclenchent des arcs électriques en chaîne entre elles.' },
    en: { name: 'Cluster Mines', tagline: '5 sub-mines · Chain-lightning blasts', description: 'Scatters 5 sub-mines that arc lightning to detonate neighboring mines in chain.' },
  },
  mine_relay: {
    fr: { name: 'Relais Électrique', tagline: 'Chaîne d’éclairs entre mines', description: 'Les explosions lancent des arcs sur les mines et ennemis voisins.' },
    en: { name: 'Minefield Relay', tagline: 'Lightning arcs chain mines', description: 'Detonations arc high-voltage bolts to nearby mines & foes.' },
  },
  mine_stasis: {
    fr: { name: 'Mines de Stase', tagline: 'Gel temporel 3,6 s sur survivants', description: 'L’explosion fige complètement les survivants pendant 3,6 secondes.' },
    en: { name: 'Stasis Mines', tagline: '3.6s temporal freeze', description: 'The blast locks surviving threats in complete stasis for 3.6s.' },
  },
  mine_supernova: {
    fr: { name: 'Mines Supernova', tagline: 'Rayon ×2,2 · Double onde 3D', description: 'Double onde de choc géante qui pulvérise les paquets serrés.' },
    en: { name: 'Supernova Mines', tagline: '×2.2 radius · Twin 3D shock', description: 'Every blast emits a giant concentric wave shredding packs.' },
  },
  pendulum_chaos: {
    fr: { name: 'Double Pendule Chaotique', tagline: 'Contrepoids supersonique + ondes de choc', description: 'Ajoute un second losange fouetté qui libère des ondes tranchantes et brèches mortelles.' },
    en: { name: 'Chaotic Double Pendulum', tagline: 'Supersonic twin bob + shock bursts', description: 'Links a high-velocity counterweight shedding razor shockwaves and lethal breaches.' },
  },
  pendulum_whip: {
    fr: { name: 'Contrepoids Fouet', tagline: 'Vitesse +40% · Brèche tranchante', description: 'Balancier supersonique rayant la carte d’une faille à haut DPS.' },
    en: { name: 'Whip Counterweight', tagline: '+40% velocity · High-DPS rift', description: 'Supersonic counterweight carving high-damage breaches across the map.' },
  },
  pendulum_hammer: {
    fr: { name: 'Marteau Gravitaire', tagline: 'Choc au zénith + brèche fissurante', description: 'Écrase l’armure ennemie dans toute la brèche ouverte au sol.' },
    en: { name: 'Gravitational Hammer', tagline: 'Apex slam + armor-shred rift', description: 'Slams a shockwave and fractures armor along the open rift.' },
  },
  pendulum_quake: {
    fr: { name: 'Pendule Sismique', tagline: 'Masse titanesque · Choc 3D + séismes', description: 'Frappe un dôme 3D au zénith et propage des secousses étourdissantes le long de l’arc.' },
    en: { name: 'Quake Pendulum', tagline: 'Titanic mass · Apex 3D slam + tremors', description: 'Slams a 3D shock dome at apex and radiates stunning seismic rings along its sweep.' },
  },
  pendulum_clock: {
    fr: { name: 'Horloge Solaire', tagline: '3 pendules à 120° · Triple brèche', description: 'Trois balanciers synchronisés ouvrent un réseau de brèches autour du cube.' },
    en: { name: 'Solar Clock', tagline: '3 pendulums at 120° · 3 rifts', description: 'Three harmonic pendulums carve three lethal breaches around you.' },
  },
  pendulum_chrono: {
    fr: { name: 'Balayage Chrono', tagline: '3 pendules rapides · Brèche -45% vitesse', description: 'Trois balanciers accélérés qui ouvrent des brèches temporelles ralentissantes.' },
    en: { name: 'Chrono Sweep', tagline: '3 fast pendulums · -45% slow rift', description: 'Three accelerated arms carving chilling temporal breaches around you.' },
  },
  diapason_crescendo: {
    fr: { name: 'Crescendo Harmonique', tagline: '+32% dégâts par pulsation & saut', description: 'Chaque pulsation et saut amplifie les dégâts et élargit les ondes dorées.' },
    en: { name: 'Harmonic Crescendo', tagline: '+32% DMG per pulse & jump', description: 'Every harmonic tick and jump escalates damage and widens golden shockwaves.' },
  },
  diapason_chord: {
    fr: { name: 'Accord Majeur', tagline: '3 cibles · Triangle laser vibrant', description: 'Relie 3 ennemis marqués par des cordes d’énergie tranchantes.' },
    en: { name: 'Major Chord', tagline: '3 targets · Energy triangle', description: 'Stretches vibrating laser strings between 3 marked targets.' },
  },
  diapason_silence: {
    fr: { name: 'Silence Absolu', tagline: 'Brise-armure + dôme 3D étourdissant 1 s', description: 'Fissure l’armure à chaque tic et déclenche un dôme étourdissant à chaque rupture.' },
    en: { name: 'Absolute Silence', tagline: 'Armor shred + 1s 3D stun dome', description: 'Fractures armor on every tick and detonates a 3D silence dome on rupture.' },
  },
  diapason_requiem: {
    fr: { name: 'Pulsation Requiem', tagline: 'Brise-armure + dôme géant', description: 'Les pulsations brisent l’armure avant un dôme étourdissant.' },
    en: { name: 'Requiem Pulse', tagline: 'Armor shred + giant dome', description: 'Harmonic ticks fracture armor before a massive stun dome.' },
  },
  guillotine_grid: {
    fr: { name: 'Grille de Coupe', tagline: 'Double axe orthogonal simultané', description: 'Tranche tout un secteur en croix sur les deux axes en même temps.' },
    en: { name: 'Execution Grid', tagline: 'Dual orthogonal blades', description: 'Slices an entire sector across both axes simultaneously.' },
  },
  guillotine_execute: {
    fr: { name: 'Exécution 4D', tagline: 'Cible le boss · ×2,35 crit · Achève <38% PV', description: 'Verrouille le plus gros ennemi avec un critique massif et brise net sous 38% PV.' },
    en: { name: '4D Execution', tagline: 'Boss lock · ×2.35 crit · Executes <38% HP', description: 'Locks onto the biggest colossus for ×2.35 crit and shatters foes below 38% HP.' },
  },
  guillotine_cross: {
    fr: { name: 'Double Guillotine', tagline: 'Coupes en X + aspiration centrale', description: 'Enchaîne deux lames diagonales en ramenant la foule au centre.' },
    en: { name: 'Twin Guillotine', tagline: 'X-cut + inward pull', description: 'Follows with an angled slash that pulls survivors to center.' },
  },
  guillotine_apex: {
    fr: { name: 'Décapiteur Apex', tagline: 'Verrouille le boss · ×2,35 dégâts', description: 'Se referme sur le plus gros colosse avec une frappe massive.' },
    en: { name: 'Apex Decapitator', tagline: 'Boss lock · ×2.35 damage', description: 'Locks directly onto the largest colossus for ×2.35 damage.' },
  },
  minkowski_army: {
    fr: { name: 'Armée de Reflets', tagline: 'Double invocation · 10 clones + éclats guidés', description: 'Déploie deux doubles par cycle jusqu’à 10 clones tirant des éclats prismatiques guidés.' },
    en: { name: 'Reflection Army', tagline: 'Twin summon · 10 clones + homing shards', description: 'Spawns two doubles per cycle up to 10 persistent clones firing homing shards.' },
  },
  minkowski_converge: {
    fr: { name: 'Convergence Temporelle', tagline: '+22% taille · +30% PV · Charge groupée', description: 'Renforce vos clones et les fait charger ensemble avec une onde de fusion.' },
    en: { name: 'Temporal Convergence', tagline: '+22% size · +30% HP · Synced surge', description: 'Boosts clone size & HP and triggers synced charges with fusion waves.' },
  },
  minkowski_armed: {
    fr: { name: 'Reflets Armés', tagline: '+12% taille · +15% PV · Tir rapide + éclats', description: 'Renforce les doubles qui tirent plus vite avec des éclats guidés.' },
    en: { name: 'Armed Reflections', tagline: '+12% size · +15% HP · Rapid fire + bolts', description: 'Reinforces doubles with faster primary fire and homing shards.' },
  },
  minkowski_implosion: {
    fr: { name: 'Implosion Chrono', tagline: '+30% taille · +45% PV · Pare les tirs + Gel', description: 'Transforme les doubles en colosses bloquant les projectiles ennemis, figeant la foule et explosant en 4D.' },
    en: { name: 'Chrono Implosion', tagline: '+30% size · +45% HP · Blocks shots + Freeze', description: 'Turns doubles into giant tanks that intercept enemy shots, freeze packs, and detonate in 4D.' },
  },
  prism_cathedral: {
    fr: { name: 'Cathédrale de Lumière', tagline: '4 prismes · Lasers permanents', description: 'Déploie 4 prismes reliés en continu par des rayons spectraux tranchants.' },
    en: { name: 'Cathedral of Light', tagline: '4 prisms · Permanent laser lattice', description: 'Links 4 crystal prisms with continuous slicing spectral lasers.' },
  },
  prism_supernova: {
    fr: { name: 'Supernova Chromatique', tagline: 'Explosion en 8 rayons toutes les 3 s', description: 'Chaque prisme libère une étoile de 8 rayons perforants toutes les 3 secondes.' },
    en: { name: 'Chromatic Supernova', tagline: '8-ray burst every 3s', description: 'Every prism erupts into an 8-ray chromatic star every 3 seconds.' },
  },
  prism_singularity_beam: {
    fr: { name: 'Faisceau Singulier', tagline: 'Méga-rayon continu fusionné · Anti-Boss', description: 'Fusionne les prismes en un méga-rayon continu sur la cible la plus massive.' },
    en: { name: 'Singularity Beam', tagline: 'Fused mega-beam · Boss melter', description: 'Fuses all prisms into a continuous mega-beam onto the largest foe.' },
  },
  focus_ult_supercluster: {
    fr: { name: 'Super-Amas 4D', tagline: '+4 polygones (15) · Mini-tétraèdres', description: 'Déploie 15 octaèdres tronqués qui se fragmentent chacun à l’impact en 3 mini-tétraèdres traqueurs explosifs.' },
    en: { name: 'Super-Cluster 4D', tagline: '+4 polygons (15) · Mini-tetrahedra', description: 'Deploys 15 truncated octahedra that each fragment into 3 explosive homing mini-tetrahedra on impact.' },
  },
  focus_ult_singularity: {
    fr: { name: 'Cœur de Singularité', tagline: '+4 polygones (15) · Micro-vortex', description: 'Déploie 15 octaèdres tronqués qui génèrent chacun un micro-vortex gravitationnel aspirant et écrasant les ennemis.' },
    en: { name: 'Singularity Core', tagline: '+4 polygons (15) · Micro-vortex', description: 'Deploys 15 truncated octahedra that each create a gravitational micro-vortex devouring nearby foes.' },
  },
  focus_ult_hypernova: {
    fr: { name: 'Hypernova Géométrique', tagline: '+4 polygones (15) · Réactions en chaîne', description: 'Déploie 15 octaèdres tronqués dont les détonations thermonucléaires déclenchent des réactions en chaîne massives.' },
    en: { name: 'Geometric Hypernova', tagline: '+4 polygons (15) · Chain reactions', description: 'Deploys 15 truncated octahedra whose thermonuclear detonations trigger massive chain reactions.' },
  },
  focus_ult_chronostasis: {
    fr: { name: 'Stase Hyperdimensionnelle', tagline: '+4 polygones (15) · Gel 4D & Fracture', description: 'Déploie 15 octaèdres tronqués qui cristallisent l’espace-temps à l’impact, gelant les cibles pendant 2.5s.' },
    en: { name: 'Hyper-Chronostasis', tagline: '+4 polygons (15) · 4D Freeze & Fracture', description: 'Deploys 15 truncated octahedra that freeze targets for 2.5s and amplify damage taken.' },
  },
  hyperfold_cube: {
    fr: { name: 'Cube Compresseur', tagline: 'Cube 3D 6 faces qui rétrécit et implose', description: 'Enferme la foule dans un cube translucide qui se contracte avant d’imploser.' },
    en: { name: 'Compressor Cube', tagline: '6-face shrinking 3D cube implosion', description: 'Traps enemies inside a shrinking 6-face cube that implodes violently.' },
  },
  hyperfold_stasis: {
    fr: { name: 'Étau Chronos', tagline: 'Fige 1,2 s · Fracture +30% dégâts subis', description: 'Immobilise les cibles comprimées 1,2 s et fracture leur armure (+30%).' },
    en: { name: 'Chronos Vise', tagline: 'Freeze 1.2s · Fracture +30% DMG taken', description: 'Freezes compressed packs for 1.2s and applies +30% armor fracture.' },
  },
  hyperfold_origami: {
    fr: { name: 'Origami Infini', tagline: '3 plis en cascade amplifiés par élimination', description: 'Déclenche jusqu’à 3 plis en chaîne dont la taille croît à chaque élimination.' },
    en: { name: 'Infinite Origami', tagline: '3 cascading folds growing on kills', description: 'Chains up to 3 cascading folds that expand larger with every kill.' },
  },
  solar_beam_ult_bifrost: {
    fr: { name: 'Bifrost Solaire', tagline: 'Largeur 6 u · Balayage 90° · ×2 dégâts boss', description: 'Élargit le rayon à 6 unités, pivote dans un cône de 90° (±45°), vaporise tirs/lasers ennemis au centre et double les dégâts sur les boss.' },
    en: { name: 'Solar Bifrost', tagline: '6-unit width · 90° sweep · 2× boss DMG', description: 'Expands beam to 6 units, sweeps within a 90° cone (±45°), blocks enemy shots/lasers at its core, and doubles damage vs bosses.' },
  },
  solar_beam_ult_singularity: {
    fr: { name: 'Singularité d’Hélios', tagline: 'Effondrement optique final · Implosion gravitationnelle 8,5 m', description: 'À la fin du tir, l’ouverture s’effondre sur elle-même en un trou noir optique qui aspire et broie les formes de vie.' },
    en: { name: 'Helios Singularity', tagline: 'Optical collapse · 8.5m gravitational implosion', description: 'When the beam concludes, the optical aperture implodes into a singularity sucking and crushing nearby targets.' },
  },
  kaleideod_ult_cathedral: {
    fr: { name: 'Cathédrale de Verre', tagline: 'Voûte prismatique 3D · Dégâts continus (0,28 s) & ralentissement', description: 'Relie les fragments actifs par des conduits prismatiques et des rideaux laser jusqu’au sol. Dès 3 fragments actifs, tous les ennemis sous la voûte subissent des dégâts toutes les 0,28 s et sont ralentis (récup. 0,5 s).' },
    en: { name: 'Glass Cathedral', tagline: '3D prism vault · Continuous damage (0.28s) & slow', description: 'Connects active shards with prismatic laser conduits and vertical ground curtains. With 3+ shards active, every enemy under the vault takes continuous cutting damage every 0.28s and is slowed (0.5s recovery).' },
  },
  kaleideod_ult_supernova: {
    fr: { name: 'Supernova Kaléidoscopique', tagline: 'Éclatement en 6 miroirs traqueurs à la mort des cibles', description: 'Chaque ennemi déréglé qui périt explose en 6 éclats de verre traqueurs qui fondent sur les formes adjacentes.' },
    en: { name: 'Kaleidoscopic Supernova', tagline: '6 homing mirror shards on disrupted kills', description: 'Disrupted targets violently shatter on death into 6 homing prism shards cascading through the swarm.' },
  },
  barrier_ult_fortress: {
    fr: { name: 'Bastion Sismique', tagline: 'Ondes de choc toutes les 1,4 s depuis les murs', description: 'Chaque barrière dressée pulse régulièrement des secousses cinétiques qui repoussent et brisent les assaillants proches.' },
    en: { name: 'Seismic Bastion', tagline: 'Shockwaves every 1.4 s from standing walls', description: 'Each standing barrier emits periodic kinetic shockwaves pushing back and damaging nearby foes.' },
  },
  barrier_ult_mirror: {
    fr: { name: 'Mur Réfracteur', tagline: 'Ricochets doublés (+1 lance) · Renvoi des tirs ennemis', description: 'Chaque projectile qui ricoche sur la paroi se dédouble en éclat prismatique et contre-attaque les orbes hostiles.' },
    en: { name: 'Refractive Wall', tagline: 'Split ricochets (+1 lance) · Deflects enemy shots', description: 'Ricocheting player shots split an extra prism lance and hostile orbs reflect back cleanly.' },
  },
  barrier_ult_prism_cage: {
    fr: { name: 'Enceinte Prismatique', tagline: '8 segments complets reliés par faisceaux tranchants', description: 'Érige tout l’octogone complet autour de vous et relie ses arêtes par des liens lumineux tranchants.' },
    en: { name: 'Prismatic Enclosure', tagline: 'Full 8-segment octagon + slicing light links', description: 'Raises the entire 8-sided polygon enclosure linked by slicing optical beams between walls.' },
  },
  cube_ult_wide6: {
    fr: { name: 'Éventail Sextuple', tagline: '6 cubes blancs par salve · Cône large 68°', description: 'Projette 6 cubes blancs en large arc de cercle pour balayer toute la ligne d’attaque.' },
    en: { name: 'Six-Cube Arc', tagline: '6 cubes per shot · Wide 68° arc', description: 'Fires 6 crisp white cubes across a wide sweeping 68° fan.' },
  },
  cube_ult_narrow4: {
    fr: { name: 'Rafale Concentrée', tagline: '4 cubes lourds · Cône fin 14° · +45% dégâts', description: 'Concentre 4 cubes rapides à fort impact dans un cône étroit et précis.' },
    en: { name: 'Focused Quartet', tagline: '4 heavy cubes · Tight 14° cone · +45% dmg', description: 'Packs 4 reinforced high-velocity cubes into a razor-tight 14° cone.' },
  },
  cube_ult_twin_burst: {
    fr: { name: 'Double Salve', tagline: '2 salves enchaînées à chaque déclenchement', description: 'Envoie deux vagues rapides de 4 cubes blancs coup sur coup.' },
    en: { name: 'Twin Volley', tagline: '2 rapid staggered salvos per cast', description: 'Doubles every shot into two back-to-back 4-cube bursts.' },
  },
  cube_ult_gatling: {
    fr: { name: 'Mitraille Cubique', tagline: 'Cadence continue (recharge ×0,54)', description: 'Décuple la cadence pour arroser le champ de salves ininterrompues de cubes.' },
    en: { name: 'Cubic Barrage', tagline: 'Rapid continuous fire (0.54× CD)', description: 'Hyper-accelerates trigger cadence into relentless 3-cube streams.' },
  },
  cube_ult_ricochet: {
    fr: { name: 'Cubes Ricochets', tagline: '0 perce · 2 rebonds propres vers les cibles', description: 'Les cubes ne traversent jamais mais ricochent proprement deux fois sur les ennemis voisins.' },
    en: { name: 'Ricochet Cubes', tagline: 'Zero pierce · 2 clean rebounds to nearby foes', description: 'Cubes shatter off on hit without piercing, deflecting twice onto adjacent enemies.' },
  },
  cube_ult_nova_ring: {
    fr: { name: 'Couronne Cubique', tagline: 'Anneau 8 cubes à 360° + cône avant 3 cubes', description: 'Libère simultanément une couronne complète de 8 cubes et un éventail ciblé de 3 cubes.' },
    en: { name: 'Omni-Cubic Crown', tagline: '8-cube 360° ring + 3 aimed cubes', description: 'Simultaneously releases an 8-cube full circle and a 3-cube aimed vanguard burst.' },
  },
};

export function getWeaponBaseText(def: WeaponDefinition, lang: Language): LocalizedWeaponBase {
  return WEAPON_BASE_LOCALE[def.id]?.[lang] ?? {
    shortName: def.shortName,
    title: def.title,
    description: def.description,
  };
}

export function getWeaponVariantText(v: WeaponVariantDef, lang: Language): LocalizedBranchText {
  const base =
    lang === 'fr' && v.weaponId === 'prism_array'
      ? { name: v.name, tagline: v.tagline, description: v.description }
      : (VARIANT_LOCALE[v.id]?.[lang] ?? {
          name: v.name,
          tagline: v.tagline,
          description: v.description,
        });
  return {
    ...base,
    role: inferBranchRole(`${base.name} ${base.tagline} ${base.description}`),
    keywords: compactKeywords(base.tagline),
  };
}

export function getWeaponUltimateText(u: UltimateVariantDef, lang: Language): LocalizedBranchText {
  const base = ULTIMATE_LOCALE[u.id]?.[lang] ?? {
    name: u.name,
    tagline: u.tagline,
    description: u.description,
  };
  return {
    ...base,
    role: inferBranchRole(`${base.name} ${base.tagline} ${base.description}`),
    keywords: compactKeywords(base.tagline),
  };
}
