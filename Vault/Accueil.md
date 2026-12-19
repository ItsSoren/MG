# Magic Geometry · v02.15.007
Point de départ pour Obsidian et les assistants. Ouvrir le dossier Vault comme coffre. Exécuter les commandes depuis la racine du jeu.

| Besoin | Note | Commande rapide |
| --- | --- | --- |
| Multijoueur, synchronisation | [[Coop]] | `node scripts/context.mjs coop` |
| Arme, projectile, dégâts, VFX | [[Armes]] | `node scripts/context.mjs egide` |
| Bonus, chances, synergies | [[Passifs]] | `node scripts/context.mjs passifs` |
| Menus, sauvegarde, réseau | [[Architecture]] | `node scripts/context.mjs coop` |
| Vérifier une modification | [[Validation]] | `npm run test:game` |
| Origine des changements et limites | [[Revision-005]] | `node scripts/context.mjs rarete` |

## Démarrage en contexte réduit
1. Chercher un thème ou un identifiant. Le résultat est limité à 60 correspondances et 12 par fichier.
2. Lire uniquement le bloc nécessaire. Exemple : `node scripts/context.mjs src/game/monolithEngine.ts 100 35`. La limite est de 120 lignes par appel. Les numéros proviennent des fichiers actuels.
3. Vérifier le comportement et le texte du jeu. Documenter les écarts restants dans la note concernée.

Pas besoin d’ouvrir tout le coffre. Les noms de fonctions restent utilisables quand les numéros de ligne changent.
