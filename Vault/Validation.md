# Validation
[[Accueil]] · [[Revision-005]]

Depuis la racine, utiliser Node 22.22 ou une version compatible. Sur une installation neuve, installer les dépendances du projet. Les scripts de contrôle utilisent le chargeur Node local.

- `npm run lint` vérifie TypeScript.
- `npm run test:game` exécute les régressions sans navigateur. L’audio est neutralisé.
- `npm run build` construit dist. Pour tester dans le navigateur, lancer `npm run preview`.
- `node --experimental-transform-types --import ./scripts/resolve.mjs scripts/testWeaponRarities.ts` contrôle les tirages. Remplacer le dernier nom par testCombatScaling.ts, testCoopSync.ts ou testFirebaseQuota.ts pour les autres contrôles.

## Recette visuelle à réaliser
1. Ouvrir la console du navigateur puis le panneau de débogage. Vérifier Focus aux rangs 1, 4 et 6, la transition de couleur à la fin de la charge, les silhouettes et chaque ultime. Surveiller les erreurs de shader.
2. Dessiner un huit avec Sillage puis s’arrêter 6 s. Observer le raccord, la disparition et le redémarrage. Contrôler une double piste et un écho.
3. Essayer Prisme sur terrain clair et sombre. Vérifier le faisceau, la rune et la disparition des marques à forte cadence.
4. Filmer Égide au ralenti, vérifier la zone de contact et le retour du Shuriken. Tester Vortex sur une vague et un boss.
5. Contrôler le marqueur d’Esquive, la lisibilité de Renaissance, les teintes mythiques et les traductions en 1280×720 puis sur mobile. Vérifier la reprise d’une copie de sauvegarde et une session à deux.

## Contrôles visuels / smoke `v03.04.000`
1. **Horloge de Stase** (Sanctuaire des Sabliers) : vérifier le cadran astrolabe architectural fin (or, cyan, obsidienne), lisible sur fond clair et sombre sans halo bleu flou.
2. **Barrière 3D décagonale** : vérifier l’arc circulaire à 10 faces (max 6 segments standard, 8 en Cage Prismatique `barrier_ult_prism_cage`) et la visibilité nette des ponts laser entre murs (`edgeFill = 0,70`).
3. **Ricochet 0 dégât joueur** : tirer `lance` ou `cube_volley` contre une Barrière 3D active et confirmer le ricochet sans aucune perte de PV du mur (`mw.hp` inchangé).
4. **Dash ennemi ease-out** : vérifier visuellement la ruée fluide d’un ennemi `glitch` (anneau sombre + éclats `glitch_light`) ainsi que les traînées de `phase_dodge` et `temporal_dash`.
