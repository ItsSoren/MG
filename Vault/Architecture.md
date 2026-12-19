# Architecture
[[Accueil]] · [[Validation]]

| Question | Où regarder |
| --- | --- |
| Lancement & Menus | src/main.tsx → App.tsx → components/GameView.tsx, ArenaSelectorModal.tsx, TesseractStudioModal.tsx |
| Cycle de jeu | game/monolithEngine.ts, step, updateWeapons, updateProjectiles, updateZones, updateEnemies |
| Détection de proximité | game/spatialGrid.ts, queryNearest et queryRadius. Les tableaux de sortie sont réutilisés. |
| Caméra | game/monolithRenderer.ts, camSmoothVx, maxLead, shakeAmp |
| Géométrie des arènes | game/arenaTopology.ts, constrainToArena, raycastArenaObstacles, monolithes de faction |
| Rendu | game/monolithRenderer.ts, focusVisuals.ts, trailMaterials.ts, graphicsQuality.ts |
| Noms et icônes | game/catalog.ts, weaponLocalization.ts, i18n.ts, components/MonolithIcons.tsx |
| Progression | game/missions.ts (Paliers 1–4 débloquent les Arènes 2–5), progression.ts (terrainMods), merits.ts, weaponTree.ts, components/LevelRoadmapModal.tsx, MeritConstellationModal.tsx |
| Sauvegardes | game/cloudSync.ts, epochReset.ts, firebaseClient.ts, firebaseQuota.ts |
| Coopération | game/turbowarpCloud.ts, spawnRemoteWeaponVisual, components/CoopLobbyOverlay.tsx |
| Outils de test | components/DebugPanelModal.tsx, game/debugSandbox.ts, scripts/ |

Les chemins sont relatifs à src sauf scripts/. Conserver les ID réseau et de sauvegarde. Examiner les migrations avant tout changement de schéma. L’index context.mjs lit le code à la demande sans copie du projet ni service externe.
