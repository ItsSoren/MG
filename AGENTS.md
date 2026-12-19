# Magic Geometry
Lire Vault/Accueil.md puis la seule note liée à la tâche. Depuis la racine, lancer `node scripts/context.mjs` pour voir les thèmes. Exemple : `node scripts/context.mjs focus`, puis `node scripts/context.mjs src/game/focus.ts 1 60`. L’outil est local et en lecture seule.
Les identifiants persistants ne sont pas les libellés. Conserver notamment hyperfold pour Focus 4D et scythe pour Égide. Ne jamais coller les deux monolithes, les fichiers lock, public, dist ou node_modules dans le contexte.
Tests ciblés dans Vault/Validation.md. Lors d’une modification, mettre à jour la note concernée et le test correspondant. Ne pas publier sans demande.

Multijoueur → Vault/Coop.md. Cadence → node scripts/context.mjs cadence. Vérifier la version dans src/game/version.ts.
