// Tiny, read-only context finder. No dependency, embeddings or API calls.
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const topics = {
  focus: ['focus.ts', 'focusVisuals.ts', 'focus.cast', 'focus.update', 'hyperfold: {', 'focusCount'],
  sillage: [
    'trailMaterials.ts',
    "case 'trail':",
    "kind === 'trail_tile'",
    'trailChainBuckets',
    'ribbonStep',
  ],
  prisme: ["case 'prism_array':", "kind === 'prism_node'", 'createPrismBifrost', 'createPrismScorch'],
  egide: ["case 'scythe':", "kind === 'scythe_wave'", 'createAegisSpike', 'spikePhase'],
  vortex: ["case 'vortex':", "kind === 'vortex_rift'", 'vortexIsCollapsing', 'createVortexGlass'],
  shuriken: ["case 'star_boomerang':", "kind === 'star_boomerang'", 'starLock', 'createStarGeometry'],
  passifs: [
    'PASSIVE_ORDER',
    'evaluateSynergies(',
    'computeStats() {',
    'takePlayerHit(',
    'passive_extension',
    'shiftSeconds',
    'revived',
    'warpSeconds',
    'gravitational_anchor',
  ],
  rarete: ['mythic', 'getChromeTintForChoice', 'pickWeighted', 'rollChoices()'],
  camera: ['camSmoothVx', 'shakeAmp', 'maxLead'],
  coop: ['coopProtocol','coopVisuals','renderRemoteCast','updateCoopSession','turbowarpCloud'],
  cadence: ['collectAttacks','castWeapon','attackTimers','getVortexCooldown'],
  mines: ['mineCount','tesseract_mine','mineCooldown'],
  esquive: ['dodgeDuration','shiftSeconds','networkSpeed'],
  perf: ['SpatialHashGrid','queryNearest(','EnemyCorrections'],
  saves: ['epochReset', 'cloudSync', 'localStorage.setItem', 'firebaseQuota'],
};
const [arg, start, count] = process.argv.slice(2);
const files = readdirSync(resolve(root, 'src'), { recursive: true })
  .map((s) => 'src/' + s.replaceAll('\\', '/'))
  .filter((s) => /\.(tsx?|css)$/.test(s))
  .sort();
const load = (f) => readFileSync(resolve(root, f), 'utf8').split(/\r?\n/);
if (!arg) {
  console.log('node scripts/context.mjs ' + Object.keys(topics).join(' | ') + ' | mot-clé');
  console.log('node scripts/context.mjs src/game/focus.ts 1 60');
} else if (files.includes(arg)) {
  const n = Math.max(1, Number(start) || 1),
    len = Math.min(120, Math.max(1, Number(count) || 60));
  console.log(
    load(arg)
      .slice(n - 1, n - 1 + len)
      .map((l, i) => n + i + ' ' + l.slice(0, 320))
      .join('\n'),
  );
} else {
  const keys = topics[arg] ?? [arg];
  let budget = 60;
  for (const f of files) {
    if (budget <= 0) break;
    const lines = load(f);
    if (keys.some((k) => f.endsWith('/' + k))) console.log(f + ' (' + lines.length + ' lignes)');
    let hits = 0;
    for (const [i, l] of lines.entries()) {
      if (!keys.some((k) => l.toLowerCase().includes(k.toLowerCase()))) continue;
      if (hits++ >= 12 || budget <= 0) break;
      console.log(f + ':' + (i + 1) + ' ' + l.trim().slice(0, 105));
      budget--;
    }
  }
}
