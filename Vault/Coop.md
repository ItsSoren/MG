# Coopération — v03.04.000
[[Accueil]] · [[Architecture]] · [[Validation]]

## Trouver le bon fichier
- `src/game/coopProtocol.ts` encode les extensions, les derniers tirs et les corrections tournantes (19 chiffres par ennemi sur 18 espèces standards, jusqu’à 8 ennemis sur relais, jusqu’à 24 sur voie directe P2P). Conserver les indices de types et l’ordre des armes.
- `src/game/coopRtcBridge.ts` gère la voie directe WebRTC P2P (`mg_fast` non-ordonné + `mg_rel` fiable), la sérialisation binaire compacte (jusqu’à 3 boss sur 15 espèces de faction avec `modifier` et jusqu’à 8 tirs récents), le ping/pong RTT/jitter et la signalisation SDP/ICE encodée en chiffres sur `☁ SIG` (sans serveur dédié).
- `src/game/turbowarpCloud.ts` gère les paquets historiques (169 + 86 chiffres, hôte 90 + 19×8 = 242 chiffres max 256 avec jusqu’à 3 boss + `modifier`), le transport hybride WebRTC + relais (100 ms min + fallback transparent), le calcul EWMA d’intervalle/jitter et la déduplication monotone des tirs par slot (`lastPlayedFireSeqBySlot`).
- `src/game/coopVisuals.ts` rejoue les tirs distants sans dégâts (portée 85 u). Ajouter ici le rendu distant de toute nouvelle arme. Vérifier aussi les branches `isVisualOnly` du simulateur.
- `src/game/monolithEngine.ts` contient `fireWeaponById` (enregistrement avec 8 tirs glissants et angle central des éventails), `castWeapon` (simulation), `updateCoopSession`, `buildHostBossStates` (jusqu’à 3 boss + `modifier`), `reconcileHostSignalAsGuest` (synchronisation stricte + purge des boss fantômes après 2 ticks absents). Lire ces fonctions séparément avec `node scripts/context.mjs coop`.
- `src/game/monolithRenderer.ts` partage le shader PBR + glint animé (`tesseract_enchant_pbr_v2`), l’aura additive arc-en-ciel/bicolore, les 16 joints d’angles et le cœur d’énergie pulsant (`renderCoopAllySkinSlot`) entre le salon `COOP_LOBBY` et le combat, ainsi que le rendu continu de `pendulumRank` et `minkowskiRank` pour les alliés.
- `src/game/spatialGrid.ts` recherche la cible vivante la plus proche. Les coordonnées sont corrigées avant reconstruction de la grille.

## Invariants
L’Esquive ralentit les autres participants. Seul le déclencheur annonce son temps restant. Le transport et le temps de partie gardent leur cadence. Ne jamais renvoyer le ralentissement reçu.
Les monstres ordinaires restent simulés localement (`worldRng` partagé pour les spawns et météo). L’hôte fait autorité stricte sur la liste (jusqu’à 3 boss simultanés), l’espèce, la mutation (`modifier`), l’apparition, la division à 50 % PV, les PV, la phase et les attaques des boss (`bossAttackSeq`/`bossAttackKind`, rejoués côté invité sans spawn/division concurrente et avec purge des boss locaux absents après 2 paquets hôte) ainsi que sur l’événement météo (`weatherKind`/`weatherRemainSec`). Le plafond visuel des zones alliées (`coopVisuals.ts`) est porté à 96 afin d’éviter la perte d’attaques visibles en combat chargé ; les projectiles et zones distants (`prism_node` 5 phases, `pylon`, `guillotine_frame`, `vortex_rift`, `mortar_shell`, `disc`, `star_boomerang`, `lance`, `cube_shard`, `familiar_bolt`) sont simulés localement côté client en lecture seule (`isVisualOnly`) sans jamais attribuer de dégâts locaux, ralentir/attirer les ennemis, secouer l’écran ni verrouiller `activeAttacks`. Les éliminations distantes ne soignent pas `passive_vampirism` en état `ghost`.
Le salon `COOP_LOBBY` lit `coopLobbySessionRef` / `coopLobbyRemotesRef` dans la boucle `rAF`, maintient un abonnement `subscribeToV2Room` + heartbeat de présence 2,4 s, affiche chaque allié avec son skin complet (couleur, matière PBR, irisation/sheen, glint/aura, joints et énergie), masque totalement le HUD de combat, fusionne les membres Firestore/relais dans `CoopLobbyOverlay` et affiche un sanctuaire cérémoniel 3D à plusieurs niveaux avec anneaux au sol à plat.


## Tester depuis la racine
- `npm run test:game`
- `node --experimental-transform-types --import ./scripts/resolve.mjs scripts/testCoopSync.ts`
- `node --experimental-transform-types --import ./scripts/resolve.mjs scripts/coopRegression.mjs`
- `npm run build`

Les tests locaux ne mesurent pas la latence du relais public. Pour valider en réseau, utiliser deux clients de même version, vérifier la visée, les morts et le retour à vitesse normale après déconnexion.
