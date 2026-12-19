# Révision v02.04.005
[[Accueil]] · [[Validation]]

Base reçue en ZIP v02.04.004. Travail séparé de GitHub. Le numéro .005 identifie cette copie.

- Le catalogue Focus était raccordé aux anciennes plaques. Simulation et rendu dédiés, suppression du traitement des plaques et de leurs ressources. L’ID hyperfold est conservé.
- Le Shuriken revenait puis était supprimé par le compteur générique de pénétration. Son temps de retour était compté deux fois.
- Les effets de plusieurs passifs manquaient. Renaissance pouvait se répéter. Warp se déclenche sur accélération car aucun dash du joueur n’était disponible.
- La trace du Prisme pouvait réfracter des projectiles après le tir. Le compteur de dégâts avançait deux fois. La charge ne doit plus être interrompue par une nouvelle invocation.
- Le Vortex initial de l’archive réduisait les dégâts par impact mais augmentait leur fréquence. Le calcul du débit prend maintenant l’intervalle en compte.
- Les mécanismes de l’Égide et les matériaux du Prisme existaient déjà. L’orientation de la lame et les contacts ont été repris. Le Sillage est plus large et ses motifs suivent les pas.
- Les tests de rareté ne connaissaient pas le quatrième palier. Le test de tirage au niveau 2 a donné 92 offres mythiques parmi les propositions d’armes, soit 3,1 %.

## Limites
Contrôle local avec les dépendances disponibles en cache, dont Firebase 11.10.0 à la place de 13.5.0. Les manifestes restent sur les versions de l’archive. Vérifier en environnement connecté avant publication. Aucun test visuel WebGL achevé pour cette copie. L’anneau rouge identifie les attaquants connus, sans détourage de leur silhouette. Le mode coop utilise une représentation simplifiée de Focus. Les simulations isolées signalent une Égide faible et un Pylône fort. Elles ne suffisent pas à établir un équilibre global. Les monolithes existent encore. Extraire les prochains systèmes progressivement.
