# Coopération — v02.17.000
[[Accueil]] · [[Architecture]] · [[Validation]]

## Trouver le bon fichier
- `src/game/coopProtocol.ts` encode les extensions, les quatre derniers tirs et les corrections tournantes (9 ennemis sur relais, jusqu’à 24 sur voie directe P2P). Conserver les indices de types et l’ordre des armes.
- `src/game/coopRtcBridge.ts` gère la voie directe WebRTC P2P (`mg_fast` non-ordonné + `mg_rel` fiable), la sérialisation binaire compacte, le ping/pong RTT/jitter et la signalisation SDP/ICE encodée en chiffres sur `☁ SIG` (sans serveur dédié).
- `src/game/turbowarpCloud.ts` gère les paquets historiques (169 + 86 chiffres, hôte 90 + 18×9 max 252), le transport hybride WebRTC + relais (100 ms min + fallback transparent), le calcul EWMA d’intervalle/jitter et la déduplication.
- `src/game/coopVisuals.ts` rejoue les tirs sans dégâts. Ajouter ici le rendu distant de toute nouvelle arme. Vérifier aussi les branches isVisualOnly du simulateur.
- `src/game/monolithEngine.ts` contient fireWeaponById (enregistrement), castWeapon (simulation), updateCoopSession (buffer adaptatif par pair + envoi 31 Hz P2P / 10 Hz relais + flush événementiel), reconcileHostSignalAsGuest (réception). Lire ces fonctions séparément avec `node scripts/context.mjs coop`.
- `src/game/spatialGrid.ts` recherche la cible vivante la plus proche. Les coordonnées sont corrigées avant reconstruction de la grille.

## Invariants
L’Esquive ralentit les autres participants. Seul le déclencheur annonce son temps restant. Le transport et le temps de partie gardent leur cadence. Ne jamais renvoyer le ralentissement reçu.
Les monstres ordinaires restent simulés localement (`worldRng` partagé pour les spawns, positions de boss et météo). L’hôte fait autorité sur l’espèce, l’apparition, les PV, la phase et les attaques des boss (`bossAttackSeq`/`bossAttackKind`, rejoués côté invité sans déclenchement aléatoire concurrent) ainsi que sur l’événement météo (`weatherKind`/`weatherRemainSec` dans l’en-tête binaire WebRTC). Le plafond visuel des zones alliées (`coopVisuals.ts`) est porté à 96 afin d’éviter la perte d’attaques visibles en combat chargé. Les corrections exigent le même identifiant et la même espèce. Les effets visuels distants (`solarBeam`, `kaleideod`, `barrier3d`, `focus`, zones/projectiles `isVisualOnly`) ne doivent jamais attribuer de dégâts locaux, ralentir/attirer les ennemis ni verrouiller `activeAttacks`. Les éliminations distantes ne soignent pas `passive_vampirism` en état `ghost`. Les positions des boss restent prioritaires.
Le salon `COOP_LOBBY` lit `coopLobbySessionRef` / `coopLobbyRemotesRef` dans la boucle `rAF`, maintient un abonnement `subscribeToV2Room` + heartbeat de présence 2,4 s, interpole les alliés hors moteur, masque totalement le HUD de combat, fusionne les membres Firestore/relais dans `CoopLobbyOverlay` (avec aperçu d’arène plat sans trous) et affiche un sanctuaire cérémoniel 3D à plusieurs niveaux avec anneaux au sol à plat (rotation `PI/2` sur X).

## Tester depuis la racine
- `npm run test:game`
- `node --experimental-transform-types --import ./scripts/resolve.mjs scripts/testCoopSync.ts`
- `node --experimental-transform-types --import ./scripts/resolve.mjs scripts/coopRegression.mjs`
- `npm run build`

Les tests locaux ne mesurent pas la latence du relais public. Pour valider en réseau, utiliser deux clients de même version, vérifier la visée, les morts et le retour à vitesse normale après déconnexion.
