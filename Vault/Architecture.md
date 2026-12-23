# Architecture
[[Accueil]] · [[Validation]]

| Question | Où regarder |
| --- | --- |
| Lancement & Menus | src/main.tsx → App.tsx → components/GameView.tsx (BossHealthTrack + Lisibilité Combat `mg_combat_clarity`), SettingsModal.tsx, ArenaSelectorModal.tsx, TesseractStudioModal.tsx |
| Cycle de jeu | game/monolithEngine.ts, step (micro-hitstop solo uniquement), updateWeapons, updateProjectiles, updateZones, updateEnemies |
| Détection de proximité | game/spatialGrid.ts, queryNearest et queryRadius. Les tableaux de sortie sont réutilisés. |
| Caméra | game/monolithRenderer.ts, camSmoothVx, maxLead, shakeAmp |
| Géométrie des arènes | game/arenaTopology.ts, constrainToArena, raycastArenaObstacles, monolithes de faction |
| Rendu | game/monolithRenderer.ts (éclairage studio 3 points `rimLight`, télégraphes double contraste, Gouverneur de Densité VFX + `setCombatClarity`, 33 ennemis + couronnes + boss + projectiles hostiles unifiés en PBR facetté + `ENEMY_FACTION_PALETTE`, anneaux Minkowski, colonnes Pylônes solides + X-ray couleur d'énergie via stencil, décors sabliers hourglassPropPool), components/GameOverKillShowcase.tsx (DA brutaliste papier/encre + trophées 3D détourés au premier plan), focusVisuals.ts, trailMaterials.ts, graphicsQuality.ts |
| Noms et icônes | game/catalog.ts (hourglass_sanctum → Les Gardiens du Temps), weaponLocalization.ts, i18n.ts, components/MonolithIcons.tsx, Polygon3DIcon.tsx |
| Progression | game/missions.ts (Paliers 1–30, Kills multi-cités & équivalence Boss/Gardiens), progression.ts (6 arènes, seuils 5k–1M), merits.ts, weaponTree.ts, components/LevelRoadmapModal.tsx, ActiveMissionCard.tsx, MeritConstellationModal.tsx |
| Sauvegardes | game/cloudSync.ts, epochReset.ts, firebaseClient.ts, firebaseQuota.ts |
| Coopération | game/turbowarpCloud.ts, spawnRemoteWeaponVisual, components/CoopLobbyOverlay.tsx |
| Outils de test | components/DebugPanelModal.tsx, game/debugSandbox.ts, scripts/ (`regression.mjs`, `auditEnemyBalance.mjs` via `npm run audit:enemies`, `auditUltimates.mjs`) |

Les chemins sont relatifs à src sauf scripts/. Conserver les ID réseau et de sauvegarde. Examiner les migrations avant tout changement de schéma. L’index context.mjs lit le code à la demande sans copie du projet ni service externe.
