import { isV4OgEligible } from './epochReset';
import type {
  EnergyColorId,
  MapStyleId,
  PlayerBannerColorId,
  PlayerTitleId,
  TesseractColorId,
  TesseractMaterialId,
} from './types';
import type { V4CoreArchetypeId } from './v4Meta';
import type { AbilityRarity } from './types';

export interface NewsRewardBundle {
  polygons: number;
  prismShards?: number;
  mapStyleId?: MapStyleId;
  tesseractColorId?: TesseractColorId;
  tesseractMaterialId?: TesseractMaterialId;
  energyColorId?: EnergyColorId;
  titleId?: PlayerTitleId;
  bannerColorId?: PlayerBannerColorId;
  coreArchetypeId?: V4CoreArchetypeId;
  coreRarity?: AbilityRarity;
}

export interface NewsEntry {
  id: string;
  dateLabelFr: string;
  dateLabelEn: string;
  version: string;
  categoryFr: string;
  categoryEn: string;
  titleFr: string;
  titleEn: string;
  summaryFr: string;
  summaryEn: string;
  highlightsFr: string[];
  highlightsEn: string[];
  featured?: boolean;
  /** Visible only to returning players flagged before the V4 global reset */
  ogOnly?: boolean;
  /** ISO timestamp when this gift/entry expires and disappears if unclaimed */
  expiresAtIso?: string;
  rewards?: NewsRewardBundle;
}

export const BETA_WARNING_NOTICE = {
  fr: 'BÊTA — Un reset partiel reste toujours possible (en particulier en cas d’abus de glitch ou de méta déséquilibrée). Merci de jouer en pleine conscience !',
  en: 'BETA — Partial resets remain possible (especially in case of glitch abuse or broken meta exploits). Thanks for playing!',
} as const;

export const OG_RESET_NEWS_ID = 'news_v4_og_reset_2026';
export const OG_MATRIX_MAP_STYLE: MapStyleId = 'og_glitch_matrix';
export const OG_MATRIX_MATERIAL: TesseractMaterialId = 'og_glitch_matrix';
export const OG_MATRIX_GLOW: EnergyColorId = 'og_matrix_glow';
export const OG_TITLE_ID: PlayerTitleId = 'og_glitch';
export const OG_BANNER_ID: PlayerBannerColorId = 'og_matrix';
export const OG_COMPENSATION_POLYGONS = 120_000;
export const OG_COMPENSATION_SHARDS = 45;

// Anchored 15 days from 2026-12-19 release: removed automatically after expiry if unclaimed.
export const RESET_GIFT_NEWS_ID = 'news_christmas_reset_2026';
export const RESET_GIFT_EXPIRES_ISO = '2027-01-03T00:00:00.000Z';
export const RESET_GIFT_RED_COLOR: TesseractColorId = 'vermilion_lacquer';
export const RESET_GIFT_MAP_STYLE: MapStyleId = 'christmas';
export const RESET_GIFT_POLYGONS = 100_000;

export const NEWS_ENTRIES: NewsEntry[] = [
  {
    id: OG_RESET_NEWS_ID,
    dateLabelFr: '25 déc. 2026',
    dateLabelEn: 'Dec 25, 2026',
    version: 'v04.01.000',
    categoryFr: 'Pack Vétéran OG [GLITCH]',
    categoryEn: 'OG Veteran Pack [GLITCH]',
    titleFr: 'Merci aux OG — Compensation Reset V4 & Skin Matrice',
    titleEn: 'Thank You OGs — V4 Reset Compensation & Matrix Skin',
    summaryFr:
      'Suite au grand reset global V4 (local + classement), ce pack est réservé aux joueurs ayant déjà joué avant la V4 pour rattraper une partie de la progression perdue et afficher votre statut OG.',
    summaryEn:
      'Following the V4 global reset (local + leaderboard), this pack is reserved for players who played before V4 to recover part of their progress and flex OG status.',
    highlightsFr: [
      '+120 000 Polygones & +45 Éclats de Prisme pour relancer immédiatement votre progression',
      'Pack exclusif OG Glitch [MATRIX] : Map Matrice (pluie numérique verte), Matériau Glitch & Glow Phosphore',
      'Titre « OG [GLITCH] » & Bannière « Matrice OG » exclusifs pour le classement',
      '1 Noyau 4D Épique offert (Prisme de Dispersion) prêt à équiper',
    ],
    highlightsEn: [
      '+120,000 Polygons & +45 Prism Shards to jumpstart your V4 progression',
      'Exclusive OG Glitch [MATRIX] Pack: Matrix Map (falling green rain), Glitch Material & Phosphor Glow',
      'Exclusive “OG [GLITCH]” Title & “OG Matrix” Banner for the leaderboard',
      '1 Free Epic 4D Core (Scatter Prism) ready to equip',
    ],
    featured: true,
    ogOnly: true,
    rewards: {
      polygons: OG_COMPENSATION_POLYGONS,
      prismShards: OG_COMPENSATION_SHARDS,
      mapStyleId: OG_MATRIX_MAP_STYLE,
      tesseractMaterialId: OG_MATRIX_MATERIAL,
      energyColorId: OG_MATRIX_GLOW,
      titleId: OG_TITLE_ID,
      bannerColorId: OG_BANNER_ID,
      coreArchetypeId: 'prism_scatter',
      coreRarity: 'epic',
    },
  },
  {
    id: RESET_GIFT_NEWS_ID,
    dateLabelFr: '19 déc. 2026',
    dateLabelEn: 'Dec 19, 2026',
    version: 'v02.19.000',
    categoryFr: 'Cadeau & Dédommagement',
    categoryEn: 'Gift & Compensation',
    titleFr: 'Dédommagement du reset & Cadeau de Noël',
    titleEn: 'Reset Compensation & Christmas Gift',
    summaryFr:
      'Suite au grand reset de progression et pour fêter la saison, récupérez ce pack offert directement dans la Boîte des News. Il sera retiré automatiquement si non réclamé sous 15 jours.',
    summaryEn:
      'Following the progression reset and to celebrate the holidays, claim this free bundle right here. It will be removed automatically if left unclaimed after 15 days.',
    highlightsFr: [
      '+100 000 Polygones ajoutés immédiatement à votre solde',
      'Style de map « Solstice de Noël » (sapins, cadeaux 3D, boules & neige)',
      'Couleur rouge du Tesseract « Vermilion Lacquer » utilisable dès le niv. 1',
    ],
    highlightsEn: [
      '+100,000 Polygons added immediately to your wallet',
      '“Christmas Solstice” map style (pines, 3D gifts, ornaments & snow)',
      'Red Tesseract color “Vermilion Lacquer” usable right from Lv. 1',
    ],
    featured: true,
    expiresAtIso: RESET_GIFT_EXPIRES_ISO,
    rewards: {
      polygons: RESET_GIFT_POLYGONS,
      mapStyleId: RESET_GIFT_MAP_STYLE,
      tesseractColorId: RESET_GIFT_RED_COLOR,
    },
  },
  {
    id: 'upd_2026_12_23_v03_16',
    dateLabelFr: '23 déc. 2026',
    dateLabelEn: 'Dec 23, 2026',
    version: 'v03.16.000',
    categoryFr: 'Difficulté, Mutations & Paliers',
    categoryEn: 'Difficulty, Mutations & Tiers',
    titleFr: 'V3.16 : Difficulté +50 %, Écart de Puissance, Mutations Refondues & 30 Paliers Recalibrés',
    titleEn: 'V3.16: +50% Difficulty, Power Gap, Reworked Mutations & Recalibrated 30 Tiers',
    summaryFr:
      'Refonte majeure de la courbe de difficulté et de la progression : hausse globale de +50 % (un mot de 5 lettres équivaut désormais à un ancien mot de 8 sans changer l’affichage), apparition d’élites renforcée, pression croissante selon votre palier, écart de puissance ×3,5 à ×5 entre débutant et vétéran, suppression de la barre de PV des Mini-Boss avec 8 mutations retravaillées et 30 paliers de missions allégés.',
    summaryEn:
      'Major difficulty and progression overhaul: +50% global difficulty increase (a 5-letter word now matches a former 8-letter word with zero UI changes), higher elite spawn rates, account-tier threat scaling, a ×3.5–×5 power gap from Tier 1 to Tier 28, Mini-Boss HP bar removal with all 8 mutations reworked, and streamlined 30 mission tiers.',
    highlightsFr: [
      'Difficulté +50 % & élites accrus : la longueur des mots de dimension est décalée (5 lettres = ancien 8 lettres) sans rien modifier visuellement, et la menace progresse avec votre palier de compte (un joueur peu amélioré se fait broyer dès le Palier 10+)',
      'Écart de puissance creusé (×3,5 à ×5) : les Mérites passent en poids ×1 / ×2 / ×5 (régén Siphon jusqu’à 1,20 PV/s) et la Maîtrise d’armes est relevée (×0,65 + jalon structurel Niv. 11) sans changer les coûts en Polygones',
      'Mini-Boss & 8 mutations retravaillées : suppression complète de la barre de PV des Mini-Boss (au-dessus et en bord d’écran), remplacée par un vrai rôle tactique de Chef de Meute avec aura de guerre ; Égide, Instable, Phase, Glitch, Colosse, Siphon et Némésis sont toutes refondues',
      '30 Paliers de Missions recalibrés : max 200 000 kills cumulés par palier, max 10 000 kills en une partie, max 3 types d’ennemis différents par palier, survie plafonnée à 12 min, et objectifs de dégâts stricts (max 30 000 par partie / 1 000 000 au total) pondérés selon chaque arme',
    ],
    highlightsEn: [
      '+50% difficulty & higher elite spawns: dimension word-length scaling shifts upward (5 letters now matches old 8 letters) with zero visual changes, and threat scales with your active mission tier so under-upgraded players get crushed at Tier 10+',
      'Stronger Tier 1 → Tier 28 power gap (×3.5 to ×5): Merit orb weights rise to ×1 / ×2 / ×5 (Siphon regen up to 1.20 HP/s) and Weapon Mastery power scales to ×0.65 with Lv. 11 structural milestones, keeping Polygon totals unchanged',
      'Mini-Boss & all 8 mutations reworked: completely removed Mini-Boss HP bars (overhead and edge arrows) and turned Mini-Bosses into tactical Warlord Pack Leaders; Aegis, Volatile, Phase, Glitch, Colossus, Siphon, and Nemesis all gain distinct combat mechanics',
      'Recalibrated 30 Mission Tiers: strictly capped at ≤ 200,000 cumulative kills per tier, ≤ 10,000 single-run kills, ≤ 3 distinct enemy factions per tier, ≤ 12 min survival, and strict damage caps (≤ 30,000 per run / ≤ 1,000,000 total) weighted per weapon',
    ],
  },
  {
    id: 'upd_2026_12_22_v03_15',
    dateLabelFr: '22 déc. 2026',
    dateLabelEn: 'Dec 22, 2026',
    version: 'v03.15.000',
    categoryFr: 'Améliorations & Polish 3D',
    categoryEn: 'Upgrades & 3D Polish',
    titleFr: 'V3.15 : Équilibrage Armes & Passifs, Cartes Unifiées & Armes 3D PBR',
    titleEn: 'V3.15: Weapon & Passive Balance, Unified Cards & Faceted 3D Weapons',
    summaryFr:
      'Audit complet et polissage de tout l’écosystème d’améliorations : rééquilibrage des 25 armes, branches et 78 ultimes (correction des pics extrêmes et relèvement des profils en retrait), affinage et synchronisation des passifs, refonte visuelle des cartes de niveau et passage des 9 familles d’armes historiques en PBR facetté.',
    summaryEn:
      'Complete audit and polish of the entire upgrade ecosystem: rebalanced all 25 weapons, branches, and 78 ultimates (smoothing extreme outliers while lifting underperformers), refined and synced passives, unified level-up cards & rarity ladder, and upgraded 9 legacy 3D weapon families to sculpted faceted PBR.',
    highlightsFr: [
      'Armes & ultimes rééquilibrés : correction de la boucle infinie d’Orbite Shuriken et du cumul au sol de Couronne Solaire, lissage de Pendule, Détonation de Lance et Crescendo, et relèvement de Sillage, Séisme, Égide, Chakram Boomerang, Diapason, Prisme et Guillotine',
      'Passifs affinés & fiches synchronisées : Extension soigne désormais 50 % des PV gagnés à l’achat, Ancre Gravitationnelle ralentit légèrement dans les 6 m, Accélération Warp se réarme plus fluidement et les descriptions (dont Renaissance ∞) reflètent exactement la simulation',
      'Cartes de niveau & raretés harmonisées : échelle chromatique unifiée (Mythique émeraude sur socle lumineux, Variante indigo, Ultime or) et bandeaux de caractéristiques épurés sans surcharge de badges',
      'Armes 3D historiques modernisées : Monolithe, Lance, Chakram, Orbites, Shuriken, Mines Tesseract, Drones, Pylônes et Salve Cubique passent en matériaux PBR facettés à contour d’encre `#0E0E10` et réfraction chromatique de bord',
    ],
    highlightsEn: [
      'Weapons & ultimates rebalanced: fixed Shuriken Orbit’s infinite loop and Solar Corona ground scorch stacking, smoothed Pendulum, Lance Detonation, and Crescendo, and lifted Trail, Quake, Aegis, Boomerang Chakram, Diapason, Prism, and Guillotine',
      'Passives refined & copy synced: Extension now heals 50% of gained max HP on pickup, Gravitational Anchor adds a light slow within 6m, Warp Acceleration re-arms smoothly, and all descriptions (including repeatable ∞ Renaissance) match simulation values',
      'Harmonized level-up cards & rarities: unified chromatic rarity ladder (emerald Mythic with luminous pedestal, indigo Variant, amber-gold Ultimate) and clean architectural spec strips replacing noisy stat pills',
      'Legacy 3D weapons modernized: Monolith, Lance, Chakram, Orbits, Shuriken, Tesseract Mines, Drones, Pylons, and Cube Volley upgraded to sculpted flat-shaded PBR with `#0E0E10` ink outlines and chromatic edge refraction',
    ],
  },
  {
    id: 'upd_2026_12_22_v03_14',
    dateLabelFr: '22 déc. 2026',
    dateLabelEn: 'Dec 22, 2026',
    version: 'v03.14.000',
    categoryFr: 'Unification Visuelle & Équilibrage',
    categoryEn: 'Visual Unification & Balance',
    titleFr: 'V3.14 : Ennemis Unifiés, Équilibrage 6 Arènes & HUD Liquide',
    titleEn: 'V3.14: Unified Enemies, 6-Arena Balance & Liquid HUD',
    summaryFr:
      'Unification architecturale complète de tous les ennemis et projectiles hostiles (géométries facettées sculptées, contour d’encre et palettes par faction), rééquilibrage progressif des courbes de PV/dégâts/boss sur les 6 arènes validé par simulation, et correction du padding mobile de la barre d’XP liquide.',
    summaryEn:
      'Complete architectural unification of all enemies and hostile projectiles (sculpted faceted geometry, crisp ink outlines, and 6-faction palettes), simulation-verified progressive enemy HP/damage/boss balancing across all 6 arenas, and a mobile padding fix for the liquid XP bar.',
    highlightsFr: [
      'Unification visuelle de tous les ennemis (33 unités standards, couronnes de Chimères et 15 boss) : remplacement des primitives brutes par des polyèdres facettés sculptés, ombrage PBR unifié et palettes cohérentes par faction',
      'Projectiles hostiles harmonisés (orbes, mortiers cubiques et flèches empennées) : même pipeline facetté à contour d’encre `#0E0E10` et traînées effilées lisibles sur tous les styles de map',
      'Équilibrage progressif des ennemis sur les 6 arènes (0–3 min fluide, 5 min tendu, 8–10+ min survie) : rampe douce en début de partie, boss moins sacs à PV et modificateurs élites/mini-boss calibrés sans nerf des armes',
      'Correction du padding mobile de la barre d’XP liquide, désormais parfaitement alignée dans le cadre du HUD sous la barre de PV',
    ],
    highlightsEn: [
      'Visual unification across all enemies (33 standard units, Chimera crowns, and 15 bosses): raw primitives replaced by sculpted faceted polyhedra, unified flat-shaded PBR materials, and cohesive 6-faction palettes',
      'Harmonized hostile projectiles (star-darts, faceted mortar cubes, and fletched crystal arrows) sharing the same faceted PBR + `#0E0E10` ink-outline pipeline across all map styles',
      'Progressive enemy balance across all 6 arenas (fluid 0–3 min, tense 5 min, intense 8–10+ min survival): smooth early ramp, tighter boss HP curves, and calibrated elite/mini-boss modifiers without weapon nerfs',
      'Fixed mobile padding on the liquid XP bar so it aligns cleanly inside the HUD frame beneath the HP bar',
    ],
  },
  {
    id: 'upd_2026_12_22_v03_13',
    dateLabelFr: '22 déc. 2026',
    dateLabelEn: 'Dec 22, 2026',
    version: 'v03.13.000',
    categoryFr: 'Polish Visuel & Game Feel',
    categoryEn: 'Visual Polish & Game Feel',
    titleFr: 'V3.13 : Éclairage 3D, Télégraphes & Mode Lisibilité',
    titleEn: 'V3.13: 3D Lighting, Telegraphs & Combat Clarity',
    summaryFr:
      'Grosse passe visuelle, sonore et ergonomique calibrée pour rester fluide à 60 FPS : éclairage studio 3 points, télégraphes ennemis à double contraste, micro-hitstop solo sur les temps forts, barre de boss avec traînée de dégâts et nouveau mode Lisibilité Combat.',
    summaryEn:
      'A balanced visual, audio, and ergonomics pass tuned for locked 60 FPS: 3-point studio lighting, dual-contrast enemy telegraphs, solo micro-hitstop on major moments, boss HP damage catch-up trail, and a new Combat Clarity mode.',
    highlightsFr: [
      'Éclairage 3D studio 3 points (lumière de contour rim-light calibrée par arène) et gouverneur automatique de densité VFX face aux hordes de fin de partie',
      'Télégraphes ennemis et boss à double contraste (liseré d’encre + balayage radial progressif) et polissage visuel Minkowski, Diapason et Mines Tesseract',
      'Game feel & audio : micro-hitstop solo (ultimes, mini-boss, boss — jamais en coop), nouveaux retours sonores de verrouillage/exécution et réactivité accrue des Mines Tesseract',
      'HUD & confort : barre de PV boss avec traînée de dégâts et repère 50 %, raccourcis [1][2][3] sur les cartes de niveau, cibles tactiles mobile >= 44 px et option « Lisibilité Combat : Standard / Épuré » (Paramètres & Pause)',
    ],
    highlightsEn: [
      '3-point studio 3D lighting (arena-calibrated rim light) and an automatic late-game VFX Density Governor that preserves enemy telegraphs in dense hordes',
      'Dual-contrast enemy and boss telegraphs (ink rim + progressive radial sweep) plus visual polish for Minkowski clones, Diapason halos, and Tesseract Mines',
      'Game feel & audio: solo-only micro-hitstop on ultimates, mini-boss breaks, and boss executions (strictly bypassed in co-op), new procedural audio cues, and snappier Tesseract Mine response',
      'HUD & comfort: boss HP damage catch-up trail with 50% threshold notch, desktop [1][2][3] level-up keycaps, >= 44px mobile touch targets, and a “Combat Clarity: Standard / Clean” toggle in Settings & Pause',
    ],
  },
  {
    id: 'upd_2026_12_22_v03_04',
    dateLabelFr: '22 déc. 2026',
    dateLabelEn: 'Dec 22, 2026',
    version: 'v03.04.000',
    categoryFr: 'Polissage & Visuels',
    categoryEn: 'Polish & Visuals',
    titleFr: 'V3.04 : Astrolabe de Stase, Barrière Décagonale & Dash Fluide',
    titleEn: 'V3.04: Stasis Astrolabe, Decagonal Barrier & Smooth Enemy Dash',
    summaryFr:
      'Refonte architecturale de l’horloge de Stase, passage des Barrières 3D en arc décagonal, dash fluide avec ease-out pour les ennemis spéciaux, ajustements Diapason/Prisme et optimisations mobile portrait.',
    summaryEn:
      'Architectural Stasis astrolabe dial rework, decagonal 3D Barrier arc, smooth ease-out enemy dashes, Diapason/Prism tuning, and mobile portrait polish.',
    highlightsFr: [
      'Horloge de Stase refaite en astrolabe architectural fin (or, cyan et obsidienne)',
      'Barrière 3D décagonale (10 faces) : max 6 murs en standard, 8 en Cage Prismatique avec ponts laser visibles, zéro dégât des projectiles alliés (ricochet uniquement)',
      'Dash ennemi fluide en ease-out : le modificateur Glitch déclenche une ruée (anneau sombre + éclats glitch_light), traînées enrichies pour Esquive de Phase et Dash Temporel',
      'Équilibrage : suppression du double facteur 0,28 sur le Diapason et affinage du rayon de pack du Prisme',
      'Mobile portrait : plafond DPR 2.0 en Élevé, plein écran 100dvh, compteurs de fin de partie allégés et contraste hostile renforcé pour les orbes ennemis sans teinte explicite',
    ],
    highlightsEn: [
      'Stasis clock redesigned as a crisp architectural astrolabe dial (gold, cyan, and obsidian)',
      'Decagonal (10-face) 3D Barrier: max 6 standard walls, 8 in Prism Cage with visible laser bridge gaps, zero damage from player projectiles (ricochet only)',
      'Smooth ease-out enemy dashes: Glitch modifier now performs a lunge dash (dark ring + glitch_light shards), plus richer Phase Dodge and Temporal Dash trails',
      'Tuning: removed duplicate 0.28 scaling factor on Diapason and refined Prism Array pack radius',
      'Mobile portrait polish: High preset DPR capped at 2.0, full-screen 100dvh, throttled Game Over showcase counters, and higher-contrast hostile fallback tint on enemy_orb projectiles',
    ],
  },
  {
    id: 'upd_2026_12_21_v3_rebalance',
    dateLabelFr: '21 déc. 2026',
    dateLabelEn: 'Dec 21, 2026',
    version: 'v03.00.000',
    categoryFr: 'Mise à jour majeure V3',
    categoryEn: 'Major V3 Update',
    titleFr: 'V3 : Rééquilibrage Global, Sanctuaire des Sabliers & Refonte Visuelle',
    titleEn: 'V3: Global Rebalance, Hourglass Sanctum & Weapon Visual Rework',
    summaryFr:
      'La grande V3 rééquilibre l’ensemble de la progression et des armes, corrige la lisibilité et l’exposition sur mobile portrait, plafonne les boss simultanés et enrichit le ressenti visuel et sonore des armes.',
    summaryEn:
      'V3 globally rebalances progression and weapons, fixes mobile portrait readability and overexposure, caps simultaneous bosses, and elevates weapon visuals, telegraphs, and audio feel.',
    highlightsFr: [
      'Nouveau royaume : Sanctuaire des Sabliers et équilibrage global Mérites / Maîtrises / dégâts',
      'Plafond de 2 boss simultanés, meilleure fenêtre d’invulnérabilité et HUD mobile portrait compact',
      'Rendu filmique anti-surexposition : halos adoucis, Prisme calibré et écran de fin nettoyé',
      'Refonte visuelle & sonore : Salve cubique évolutive (R1 → Ultime), Guillotine lestée, anneau de Mortier, mines Tesseract armées, retour Étoile et Barrière 3D réactive',
    ],
    highlightsEn: [
      'New realm: Hourglass Sanctum plus global Merit / Mastery / damage curve rebalance',
      '2 simultaneous boss cap, fairer invulnerability window, and compact mobile portrait HUD',
      'Filmic anti-overexposure tone curve: moderated halos, calibrated Prism Beam, and layered Game Over showcase',
      'Weapon visual & SFX overhaul: escalating Cube Volley (R1 → Ult), weighty Guillotine snap, Mortar landing ring, armed Tesseract mines, Star return trail, and reactive 3D Barrier',
    ],
  },
  {
    id: 'upd_2026_12_19_map_styles',
    dateLabelFr: '19 déc. 2026',
    dateLabelEn: 'Dec 19, 2026',
    version: 'v02.19.000',
    categoryFr: 'Cosmétiques & UI',
    categoryEn: 'Cosmetics & UI',
    titleFr: '8 Styles de Map & Boîte des News',
    titleEn: '8 Map Styles & News Inbox',
    summaryFr:
      'Une nouvelle section du Studio permet de changer la palette, l’éclairage, le brouillard et les décors 3D de chaque arène.',
    summaryEn:
      'A new Studio section lets you change every arena’s palette, lighting, fog, and 3D props.',
    highlightsFr: [
      '8 styles déblocables à 15 000 Polygones (purement visuels)',
      'Noël, Sakura, Aurore, Obsidienne, Synthwave, Marbre & Or, Bio-Nébuleuse, Blueprint',
      'Nouvelle Boîte des News pour suivre les mises à jour et récupérer vos cadeaux',
    ],
    highlightsEn: [
      '8 unlockable styles at 15,000 Polygons each (cosmetic only)',
      'Christmas, Sakura, Aurora, Obsidian, Synthwave, Gilded, Bio Nebula, Blueprint',
      'New News Inbox to follow game updates and claim gifts',
    ],
  },
  {
    id: 'upd_2026_12_14_dodge_coop',
    dateLabelFr: '14 déc. 2026',
    dateLabelEn: 'Dec 14, 2026',
    version: 'v02.17.400',
    categoryFr: 'Gameplay & Multi',
    categoryEn: 'Gameplay & Co-op',
    titleFr: 'Esquive 4D ×2 & Synchronisation Boss',
    titleEn: '4D Dodge ×2 & Boss Sync',
    summaryFr:
      'Refonte du Décalage 4D pour un ressenti explosif sans jamais figer vos alliés, et grosse passe de synchronisation dédiée aux boss en multijoueur.',
    summaryEn:
      'Reworked 4D Dodge so it never freezes teammates, alongside a major dedicated boss sync pass in co-op.',
    highlightsFr: [
      'Esquive 4D : temps & vitesse en ×2 (1 s par défaut, jusqu’à 2,5 s au rang max)',
      'Effet Zap électrique 1000 ms en multijoueur sans aucune coupure',
      'Envoi instantané des attaques/morts de boss et fin de partie si tout le salon tombe',
      'Skins complets des tesseracts (couleurs, matières PBR et enchantements) visibles entre joueurs',
    ],
    highlightsEn: [
      '4D Dodge: ×2 time & speed (1 s base, up to 2.5 s at max rank)',
      '1000 ms electric Zap visual delay in co-op with zero teammate freeze',
      'Instant boss attack/death sync and automatic defeat when all active players fall',
      'Full tesseract skins (colors, PBR materials, enchantments) visible between players',
    ],
  },
  {
    id: 'upd_2026_12_06_katnys_economy',
    dateLabelFr: '6 déc. 2026',
    dateLabelEn: 'Dec 6, 2026',
    version: 'v02.16.210',
    categoryFr: 'Événement & Économie',
    categoryEn: 'Event & Economy',
    titleFr: 'Événement KATNYS & Économie 1 000 000 ◆',
    titleEn: 'KATNYS Event & 1,000,000 ◆ Economy',
    summaryFr:
      'Ajout d’un événement rare plein de cœurs roses et refonte exponentielle de toute l’économie jusqu’au million de Polygones.',
    summaryEn:
      'Added a rare pink heart-filled event and rebalanced the entire upgrade economy exponentially to 1,000,000 Polygons.',
    highlightsFr: [
      'Événement KATNYS (1 % de chance, 30 s) avec ciel sakura et halos de cœurs 3D',
      'Feuille de route de niveau portée à 300 000 Polygones exponentiels',
      'Solde de Polygones affiché partout (Menu principal, Pause, Fin de partie, Studio)',
    ],
    highlightsEn: [
      'KATNYS event (1% spawn chance, 30 s) with sakura tint and 3D heart halos',
      'Level Roadmap scaled exponentially to 300,000 Polygons total',
      'Polygon wallet now displayed everywhere (Main Menu, Pause, Game Over, Studio)',
    ],
  },
  {
    id: 'upd_2026_11_28_white_tesseract_vfx',
    dateLabelFr: '28 nov. 2026',
    dateLabelEn: 'Nov 28, 2026',
    version: 'v02.15.080',
    categoryFr: 'Combats & VFX',
    categoryEn: 'Combat & VFX',
    titleFr: 'Tesseract Blanc & Effets de dépense',
    titleEn: 'White Tesseract & Spend VFX',
    summaryFr:
      'Les reliques blanches gagnent une onde de choc plus large et chaque achat anime les Polygones dépensés.',
    summaryEn:
      'White Tesseract relics now trigger a much wider shockwave, and each upgrade animates spent Polygons flying outward.',
    highlightsFr: [
      'Explosion du Tesseract Blanc ×3 en portée (45 m) : réduit les ennemis à 50 % PV',
      'Animation des Polygones dépensés à chaque achat (coût ÷ 10)',
    ],
    highlightsEn: [
      'White Tesseract nova range ×3 (45 m), cutting enemies inside to 50% max HP',
      'Flying Polygon spend animation on every upgrade (cost ÷ 10)',
    ],
  },
  {
    id: 'upd_2026_11_17_offline_solar',
    dateLabelFr: '17 nov. 2026',
    dateLabelEn: 'Nov 17, 2026',
    version: 'v02.14.320',
    categoryFr: 'Stabilité & Armes',
    categoryEn: 'Stability & Weapons',
    titleFr: 'Sauvegarde hors-ligne & Rayon Solaire',
    titleEn: 'Offline Save Protection & Solar Ray',
    summaryFr:
      'Votre progression locale reste totalement sécurisée même sans connexion internet, et le Rayon Solaire gagne en puissance et en défense.',
    summaryEn:
      'Your local progression stays fully protected even without internet, and Solar Ray gains major damage and defensive blocking.',
    highlightsFr: [
      'Protection anti-crash en mode hors-ligne avec bannière de sauvegarde locale',
      'Fusion automatique gardant toujours le profil le plus avancé à la reconnexion',
      'Solar Ray : dégâts ×2 et interception des projectiles/lasers dans son axe',
      'Correction des projectiles ennemis supprimés à tort en qualité Faible',
    ],
    highlightsEn: [
      'Crash-proof offline fallback with local save notification banner',
      'Automatic cloud merge preserving whichever profile has the highest progress',
      'Solar Ray: ×2 damage and blocks enemy projectiles/lasers along its core',
      'Fixed enemy projectiles being culled early on Low graphics quality',
    ],
  },
  {
    id: 'upd_2026_11_04_perf_balance',
    dateLabelFr: '4 nov. 2026',
    dateLabelEn: 'Nov 4, 2026',
    version: 'v02.13.150',
    categoryFr: 'Optimisation',
    categoryEn: 'Performance',
    titleFr: 'Optimisation Boss, Raretés & Onde',
    titleEn: 'Boss Optimization, Rarities & Wave',
    summaryFr:
      'Suppression des saccades à l’apparition des boss et au premier tir du Solar Ray, accompagnée d’un rééquilibrage des raretés et du recul.',
    summaryEn:
      'Removed frame spikes on boss spawns and first Solar Ray casts, alongside rarity and knockback rebalancing.',
    highlightsFr: [
      'Préchauffage des géométries et particules pour des apparitions de boss fluides',
      'Rééquilibrage des raretés d’armes et du passif Amplitude (réduit de moitié)',
      'Onde de choc et Ancre gravitationnelle restaurées sur le recul des ennemis',
    ],
    highlightsEn: [
      'Prewarmed geometries and particle pools for stutter-free boss spawns',
      'Rebalanced weapon rarities and halved passive Area growth',
      'Restored full knockback behavior on shockwaves and anchor pulses',
    ],
  },
  {
    id: 'upd_2026_10_21_coop_lobby',
    dateLabelFr: '21 oct. 2026',
    dateLabelEn: 'Oct 21, 2026',
    version: 'v02.12.040',
    categoryFr: 'Multijoueur',
    categoryEn: 'Multiplayer',
    titleFr: 'Salon Co-op WebRTC & Relais Temps Réel',
    titleEn: 'WebRTC Co-op Lobby & Live Relay',
    summaryFr:
      'Lancement du multijoueur coopératif jusqu’à 9 joueurs avec salons publics ou privés, code à 6 chiffres et synchronisation déterministe.',
    summaryEn:
      'Launched up to 9-player cooperative multiplayer with public/private rooms, 6-digit codes, and deterministic sync.',
    highlightsFr: [
      'Salons publics et privés avec liste des joueurs prêts et aperçu d’arène',
      'Liaison WebRTC directe à faible latence avec relais Cloud de secours',
      'Apparition synchronisée des vagues, élites et attaques visibles entre alliés',
    ],
    highlightsEn: [
      'Public and private rooms with live ready roster and arena preview',
      'Low-latency direct WebRTC links with automatic cloud relay fallback',
      'Synchronized wave spawns, elites, and visible teammate attacks',
    ],
  },
  {
    id: 'upd_2026_10_09_arsenal_exp',
    dateLabelFr: '9 oct. 2026',
    dateLabelEn: 'Oct 9, 2026',
    version: 'v02.11.090',
    categoryFr: 'Arsenal',
    categoryEn: 'Arsenal',
    titleFr: 'Barrière 3D, KaléideoD & Concentration Solaire',
    titleEn: '3D Barrier, KaleideoD & Solar Beam',
    summaryFr:
      'Trois nouvelles armes géométriques majeures rejoignent le catalogue avec leurs variantes et ultimes exclusifs.',
    summaryEn:
      'Three major geometric weapons join the arsenal with dedicated variants and ultimate evolutions.',
    highlightsFr: [
      'Barrière 3D octogonale bloquant et ricochant les tirs ennemis',
      'KaléideoD avec téléportations rapides et rayons prismatiques',
      'Salve Cubique ajoutée à la progression des armes de départ',
    ],
    highlightsEn: [
      'Octagonal 3D Barrier physically blocking and ricocheting enemy shots',
      'KaleideoD with fast teleports and sharp prismatic beams',
      'Cubic Volley added to the starter weapon unlock track',
    ],
  },
  {
    id: 'upd_2026_09_26_constellation',
    dateLabelFr: '26 sept. 2026',
    dateLabelEn: 'Sep 26, 2026',
    version: 'v02.10.015',
    categoryFr: 'Progression',
    categoryEn: 'Progression',
    titleFr: 'Constellation des Mérites & Arbre d’Armes',
    titleEn: 'Merit Constellation & Weapon Tree',
    summaryFr:
      'Ouverture du Sanctuaire des Mérites, de la forge groupée et des maîtrises permanentes pour personnaliser votre style de jeu.',
    summaryEn:
      'Opened the Merit Shrine, batch forging, and permanent mastery branches to shape your build.',
    highlightsFr: [
      'Forge d’orbes Normaux, Puissants et Ultimes dans la Constellation 3D',
      'Déblocage des variantes et ultimes propres à chaque arme',
      '8 rangs de maîtrise persistants pour affiner vos builds préférés',
    ],
    highlightsEn: [
      'Forge Normal, Powerful, and Ultimate orbs inside the 3D Constellation',
      'Unlock signature variants and ultimates for every weapon',
      '8 persistent mastery ranks to fine-tune favorite builds',
    ],
  },
  {
    id: 'upd_2026_09_11_arenas_codex',
    dateLabelFr: '11 sept. 2026',
    dateLabelEn: 'Sep 11, 2026',
    version: 'v02.09.000',
    categoryFr: 'Monde & Classement',
    categoryEn: 'World & Leaderboard',
    titleFr: '6 Arènes, Codex & Classement Mondial',
    titleEn: '6 Arenas, Codex & Global Leaderboard',
    summaryFr:
      'Introduction des 6 arènes uniques avec multiplicateurs d’XP, du Codex récompensé et du classement en ligne.',
    summaryEn:
      'Introduced 6 distinct arenas with XP multipliers, the rewarded Codex, and global online leaderboards.',
    highlightsFr: [
      'Base, Désert de Brume, Zone des Colonnes, Abysse, Île Colossale et Sanctuaire des Sabliers',
      'Codex complet des formes ennemies avec primes en Polygones',
      'Studio du Tesseract : couleurs, matières PBR, énergies et enchantements',
    ],
    highlightsEn: [
      'Base, Fog Desert, Columns Zone, Abyss, Colossal Island, and Hourglass Sanctum',
      'Complete enemy shape Codex with Polygon discovery bounties',
      'Tesseract Studio: colors, PBR materials, energies, and enchantments',
    ],
  },
];

export function isNewsEntryExpired(entry: NewsEntry, nowMs = Date.now()): boolean {
  if (!entry.expiresAtIso) return false;
  const expiresMs = Date.parse(entry.expiresAtIso);
  if (!Number.isFinite(expiresMs)) return false;
  return nowMs >= expiresMs;
}

export function getVisibleNewsEntries(
  claimedNewsIds: string[] | undefined,
  nowMs = Date.now()
): NewsEntry[] {
  const claimed = new Set(claimedNewsIds ?? []);
  const ogEligible = isV4OgEligible();
  return NEWS_ENTRIES.filter((entry) => {
    if (entry.ogOnly && !ogEligible && !claimed.has(entry.id)) return false;
    if (!entry.expiresAtIso) return true;
    // Remove expired gift entry automatically if not claimed within 15 days.
    if (isNewsEntryExpired(entry, nowMs) && !claimed.has(entry.id)) return false;
    return true;
  });
}

export function getGiftRemainingMs(entry: NewsEntry, nowMs = Date.now()): number {
  if (!entry.expiresAtIso) return 0;
  return Math.max(0, Date.parse(entry.expiresAtIso) - nowMs);
}

export function formatGiftCountdown(remainingMs: number, lang: 'fr' | 'en'): string {
  const totalSec = Math.max(0, Math.floor(remainingMs / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  if (days > 0) {
    return lang === 'fr' ? `${days}j ${hours}h` : `${days}d ${hours}h`;
  }
  if (hours > 0) {
    return lang === 'fr' ? `${hours}h ${mins}m` : `${hours}h ${mins}m`;
  }
  return lang === 'fr' ? `${Math.max(1, mins)} min` : `${Math.max(1, mins)} min`;
}

export function getUnclaimedGiftCount(
  claimedNewsIds: string[] | undefined,
  nowMs = Date.now()
): number {
  const claimed = new Set(claimedNewsIds ?? []);
  return getVisibleNewsEntries(claimedNewsIds, nowMs).filter(
    (entry) => Boolean(entry.rewards) && !claimed.has(entry.id) && !isNewsEntryExpired(entry, nowMs)
  ).length;
}

export function getUnreadNewsCount(
  claimedNewsIds: string[] | undefined,
  seenNewsIds: string[] | undefined,
  nowMs = Date.now()
): number {
  const claimed = new Set(claimedNewsIds ?? []);
  const seen = new Set(seenNewsIds ?? []);
  let count = 0;
  for (const entry of getVisibleNewsEntries(claimedNewsIds, nowMs)) {
    const hasPendingGift = Boolean(entry.rewards) && !claimed.has(entry.id) && !isNewsEntryExpired(entry, nowMs);
    if (hasPendingGift || !seen.has(entry.id)) count++;
  }
  return count;
}
