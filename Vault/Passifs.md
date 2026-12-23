# Passifs et raretés
[[Accueil]] · [[Armes]] · [[Validation]]

Les 15 modules sont dans PASSIVE_ORDER. Quatre emplacements par partie. Rechercher leur ID dans catalog.ts, monolithEngine.ts et MonolithIcons.tsx. Vérifier rollChoices, applyUpgrade et debugGrantPassive séparément.

| ID après passive_ | Effet et point d’entrée |
| --- | --- |
| damage | **Toutes les armes** : +19 % de dégâts (10 rangs). Inclut aussi les orbes renvoyés par `barrier_ult_mirror`. |
| reload | **Toutes les armes** : +15 % de cadence / vitesse d’action (8 rangs). Accélère aussi `attackTimers`, `orbit`, charge/ticks/CD de `solar_beam`, tir/déphasage de `kaleideod`, `pendulum`, `minkowski`, disques et zones. |
| area | **Toutes les armes** : +8,5 % de portée, largeur et taille (7 rangs). Appliqué aux hitboxes, portées, faisceaux et rendus 3D (y compris `laser`, `solar_beam`, `kaleideod`, `hyperfold`, `barrier_3d`, `familiar`, `disc`, `orbit`, `pendulum`, `whip`, `diapason`, `arc`, `prism_array`, `guillotine`). |
| crit | **Toutes les armes** : +13 % de chance critique ×2,2 (8 rangs), actif y compris sur les frappes principales de `prism_node`. |
| hull | **Joueur** : +90 PV max et +0,35 PV/s par rang (9 rangs, plafond régén `4,5` PV/s). Soigne 50 % du gain max à l’achat. |
| vampirism | **Joueur** : +5 PV par série d’éliminations (`max(10, 26 - 3×rang)`, cap `100 PV/s`) et +12 % d’aimant par rang (5 rangs). |
| extension | **Joueur** : PV max ×1,15 par rang, 3 rangs. Arrondi à chaque achat et soigne 50 % du gain max (aligné sur Coque, v03.15.000). |
| spectral_void | **Joueur** : +5 % de vitesse par rang, 8 rangs, computeStats |
| renaissance | **Joueur** : 5 % par rang, 10 rangs, répétable à chaque coup fatal (`∞`) avec retour à 50 % PV et onde cataclysmique, takePlayerHit |
| dimensional_dodge | **Joueur** : 5 % par rang, 6 rangs. Évite le coup, protège et décale la réalité pendant `1 + (rang - 1) × 0,3 s` (max `2,5 s`) : `hostileDt` ralentit les ennemis et le joueur passe à vitesse `×2` / temps `×2` pendant `shiftSeconds > 0`. Effet visuel Sandevistan (rémanences 4D du Tesseract + post-traitement chromatique/spectre dans `focusVisuals.ts` et `monolithRenderer.ts`). |
| warp_acceleration | +8 % de cadence par rang pendant 2 s au franchissement de 5 unités/s, réarmement sous 3 unités/s (v03.15.000) |
| gravitational_anchor | Répulsion et léger ralentissement (`0,25 s`) à moins de 6 unités, hors boss, updateEnemies (v03.15.000) |

Siphon et Coque n’augmentent pas directement la vitesse. Les neuf duos sont définis par evaluateSynergies puis appliqués via refreshArsenalCacheIfNeeded et computeStats. Une description modifiée dans le catalogue ne change pas la simulation.

## Raretés
Commun, rare, épique, mythique. Pour une nouvelle rareté, vérifier AbilityRarity, les poids de rollChoices, weaponTree.ts, GameView.tsx, ChromeTiltCard.tsx, MeritConstellationModal.tsx et les scripts de statistiques. Les poids sont relatifs et varient avec les choix disponibles. Renaissance pèse 0,12 à la première offre et Esquive 0,25. Les armes mythiques sont Focus et Minkowski. Depuis v03.15.000, la rareté Mythique est unifiée en émeraude (`#059669`/`#10B981`/`#D1FAE5`) sur les cartes, bandeaux et socles d’icônes (Variante indigo, Ultime or ambré).

## Mérites (`merits.ts`)
Poids des orbes : Normal `×1`, Puissant `×2`, Ultime `×5` (`MERIT_SIPHON_REGEN_CAP = 1,20 PV/s`, soit `0,06 PV/s` par unité, depuis v03.16.000). Visuels UI (`AstralIcons.tsx` `MeritOrbVisual`) et au sol (`monolithRenderer.ts`) en boules lumineuses à emblème double « M ».
