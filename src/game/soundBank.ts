/**
 * Procedural Web Audio synthesizer bank — crystalline geometric signature.
 * Zero external assets; every voice uses tight transients, harmonic glass FM
 * partials, and controlled sub-bass designed to sit cleanly beneath the limiter.
 */

export type SoundBankHelpers = {
  getNoiseBuffer: (ctx: AudioContext) => AudioBuffer;
  canPlay: (key: string, minGapMs: number) => boolean;
};

const jitter = (base: number, pct = 0.06): number =>
  base * (1 + (Math.random() * 2 - 1) * pct);

/** FM crystalline bell/glass ping (geometric signature voice). */
function glassPing(
  ctx: AudioContext,
  dest: AudioNode,
  t: number,
  freq: number,
  dur: number,
  amp: number,
  modRatio = 2.41,
  modDepth = 0.65
): void {
  const carrier = ctx.createOscillator();
  const mod = ctx.createOscillator();
  const modGain = ctx.createGain();
  const env = ctx.createGain();

  carrier.type = 'sine';
  carrier.frequency.setValueAtTime(freq, t);
  mod.type = 'sine';
  mod.frequency.setValueAtTime(freq * modRatio, t);

  modGain.gain.setValueAtTime(freq * modDepth, t);
  modGain.gain.exponentialRampToValueAtTime(0.01, t + Math.max(0.02, dur * 0.55));

  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(amp, t + 0.004);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  mod.connect(modGain);
  modGain.connect(carrier.frequency);
  carrier.connect(env);
  env.connect(dest);

  mod.start(t);
  carrier.start(t);
  const stopAt = t + dur + 0.02;
  mod.stop(stopAt);
  carrier.stop(stopAt);
}

/** Crisp oscillator sweep with optional filter. */
function toneSweep(
  ctx: AudioContext,
  dest: AudioNode,
  t: number,
  type: OscillatorType,
  f0: number,
  f1: number,
  dur: number,
  amp: number,
  filterFreq?: number
): void {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, f0), t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);

  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(amp, t + Math.min(0.006, dur * 0.2));
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  if (filterFreq) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(filterFreq, t);
    osc.connect(f);
    f.connect(env);
  } else {
    osc.connect(env);
  }
  env.connect(dest);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

/** Filtered noise transient burst. */
function noiseBurst(
  ctx: AudioContext,
  dest: AudioNode,
  noiseBuffer: AudioBuffer,
  t: number,
  filterType: BiquadFilterType,
  f0: number,
  f1: number,
  q: number,
  dur: number,
  amp: number
): void {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filt = ctx.createBiquadFilter();
  filt.type = filterType;
  filt.Q.setValueAtTime(q, t);
  filt.frequency.setValueAtTime(Math.max(40, f0), t);
  filt.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(amp, t + Math.min(0.005, dur * 0.25));
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  src.connect(filt);
  filt.connect(env);
  env.connect(dest);
  src.start(t);
  src.stop(t + dur + 0.02);
}

function playChord(
  ctx: AudioContext,
  dest: AudioNode,
  t: number,
  freqs: number[],
  dur: number,
  amp: number,
  stagger = 0.032,
  ratio = 2.0,
  depth = 0.35
): void {
  for (let i = 0; i < freqs.length; i++) {
    glassPing(ctx, dest, t + i * stagger, freqs[i], dur, amp, ratio, depth);
  }
}

export class SoundBank {
  // ---------------------------------------------------------------------------
  // 1. Weapons, Variants & Ultimates (34 distinct procedural SFX)
  // ---------------------------------------------------------------------------

  playLanceShot(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('lanceShot', 55)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'triangle', jitter(2100, 0.05), jitter(520, 0.06), 0.065, 0.065);
    noiseBurst(ctx, dest, h.getNoiseBuffer(ctx), t, 'highpass', 3200, 1400, 1.2, 0.04, 0.035);
  }

  playLanceRicochet(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('lanceRicochet', 45)) return;
    const t = ctx.currentTime;
    glassPing(ctx, dest, t, jitter(1760, 0.08), 0.12, 0.05, 2.75, 0.55);
  }

  playCubeVolleyShot(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('cubeVolleyShot', 65)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'square', jitter(760, 0.08), jitter(260, 0.08), 0.055, 0.04, 1800);
    toneSweep(ctx, dest, t + 0.015, 'triangle', jitter(1020, 0.08), jitter(380, 0.08), 0.045, 0.035);
  }

  playOrbitSlice(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('orbitSlice', 95)) return;
    const t = ctx.currentTime;
    glassPing(ctx, dest, t, jitter(1320, 0.09), 0.1, 0.038, 3.0, 0.45);
    noiseBurst(ctx, dest, h.getNoiseBuffer(ctx), t, 'bandpass', 2600, 4200, 2.2, 0.07, 0.025);
  }

  playOrbitDeflect(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('orbitDeflect', 65)) return;
    const t = ctx.currentTime;
    glassPing(ctx, dest, t, jitter(1980, 0.06), 0.16, 0.06, 2.0, 0.7);
  }

  playDroneShot(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('droneShot', 70)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'sine', jitter(1480, 0.09), jitter(620, 0.09), 0.048, 0.036);
  }

  playDroneTetherHum(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('droneTetherHum', 220)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'sawtooth', jitter(440, 0.04), jitter(490, 0.04), 0.11, 0.022, 1100);
  }

  playChakramThrow(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('chakramThrow', 90)) return;
    const t = ctx.currentTime;
    noiseBurst(ctx, dest, h.getNoiseBuffer(ctx), t, 'bandpass', 900, 2400, 2.5, 0.13, 0.045);
    glassPing(ctx, dest, t, jitter(940, 0.07), 0.13, 0.035, 1.5, 0.35);
  }

  playChakramBounce(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('chakramBounce', 45)) return;
    const t = ctx.currentTime;
    glassPing(ctx, dest, t, jitter(2240, 0.1), 0.09, 0.042, 2.41, 0.48);
  }

  playQuakeSlam(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('quakeSlam', 110)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'sine', 135, 34, 0.28, 0.14);
    noiseBurst(ctx, dest, h.getNoiseBuffer(ctx), t, 'lowpass', 720, 180, 1.2, 0.2, 0.08);
    glassPing(ctx, dest, t, jitter(293.66, 0.04), 0.18, 0.03, 2.0, 0.4);
  }

  playQuakeAftershock(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('quakeAftershock', 130)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'triangle', 92, 28, 0.24, 0.09, 320);
  }

  playPylonPlant(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('pylonPlant', 110)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'triangle', 220, 74, 0.14, 0.08);
    glassPing(ctx, dest, t + 0.02, jitter(587.33, 0.03), 0.22, 0.055, 2.0, 0.6);
  }

  playPylonZap(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('pylonZap', 75)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'sawtooth', jitter(1650, 0.1), jitter(420, 0.1), 0.05, 0.035, 2600);
    noiseBurst(ctx, dest, h.getNoiseBuffer(ctx), t, 'highpass', 2400, 3800, 1.0, 0.035, 0.028);
  }

  playTrailDeploy(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('trailDeploy', 160)) return;
    const t = ctx.currentTime;
    glassPing(ctx, dest, t, jitter(1174.66, 0.06), 0.14, 0.026, 1.98, 0.25);
  }

  playTrailLoopSeal(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('trailLoopSeal', 140)) return;
    const t = ctx.currentTime;
    playChord(ctx, dest, t, [587.33, 880, 1174.66, 1760], 0.32, 0.045, 0.025, 2.0, 0.35);
  }

  playTrailSnap(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('trailSnap', 100)) return;
    const t = ctx.currentTime;
    noiseBurst(ctx, dest, h.getNoiseBuffer(ctx), t, 'bandpass', 1800, 520, 1.8, 0.1, 0.075);
    toneSweep(ctx, dest, t, 'triangle', 980, 210, 0.09, 0.06);
  }

  playMineDrop(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('mineDrop', 70)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'triangle', jitter(340, 0.06), 110, 0.06, 0.065);
  }

  playMineArm(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('mineArm', 80)) return;
    const t = ctx.currentTime;
    glassPing(ctx, dest, t, 880, 0.06, 0.032, 2.0, 0.2);
    glassPing(ctx, dest, t + 0.055, 1318.5, 0.07, 0.036, 2.0, 0.2);
  }

  playMineDetonate(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers, big = false): void {
    if (!h.canPlay('mineDetonate', 65)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'sine', big ? 165 : 135, 28, big ? 0.42 : 0.26, big ? 0.18 : 0.13);
    noiseBurst(
      ctx,
      dest,
      h.getNoiseBuffer(ctx),
      t,
      'bandpass',
      big ? 2400 : 1800,
      360,
      0.9,
      big ? 0.28 : 0.18,
      big ? 0.12 : 0.085
    );
    glassPing(ctx, dest, t, jitter(big ? 1046.5 : 1396.9, 0.08), 0.2, 0.04, 2.75, 0.65);
  }

  playFocusCast(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('focusCast', 120)) return;
    const t = ctx.currentTime;
    playChord(ctx, dest, t, [523.25, 783.99, 1318.51], 0.22, 0.038, 0.02, 2.41, 0.42);
  }

  playFocusFragment(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('focusFragment', 55)) return;
    const t = ctx.currentTime;
    glassPing(ctx, dest, t, jitter(1975.5, 0.12), 0.12, 0.038, 2.9, 0.55);
    noiseBurst(ctx, dest, h.getNoiseBuffer(ctx), t, 'highpass', 2800, 4600, 1.4, 0.05, 0.03);
  }

  playSolarCharge(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('solarCharge', 250)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'sine', 220, 880, 0.85, 0.055);
    toneSweep(ctx, dest, t, 'triangle', 440, 1320, 0.85, 0.03, 2400);
  }

  playSolarFire(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('solarFire', 250)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'sine', 160, 38, 0.6, 0.16);
    noiseBurst(ctx, dest, h.getNoiseBuffer(ctx), t, 'bandpass', 1400, 620, 0.8, 0.55, 0.11);
    playChord(ctx, dest, t, [440, 659.25, 880], 0.5, 0.045, 0.015, 2.0, 0.5);
  }

  playSolarCollapse(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('solarCollapse', 250)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'sine', 620, 34, 0.55, 0.14);
    glassPing(ctx, dest, t, 880, 0.3, 0.04, 1.5, 0.7);
  }

  playKaleideodBlink(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('kaleideodBlink', 90)) return;
    const t = ctx.currentTime;
    glassPing(ctx, dest, t, jitter(2349.3, 0.14), 0.08, 0.032, 3.1, 0.55);
  }

  playKaleideodShard(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('kaleideodShard', 65)) return;
    const t = ctx.currentTime;
    glassPing(ctx, dest, t, jitter(1661.2, 0.12), 0.11, 0.035, 2.41, 0.45);
  }

  playBarrierRise(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('barrierRise', 180)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'triangle', 95, 210, 0.24, 0.08, 600);
    glassPing(ctx, dest, t + 0.04, 783.99, 0.24, 0.045, 2.0, 0.35);
  }

  playBarrierRicochet(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('barrierRicochet', 50)) return;
    const t = ctx.currentTime;
    glassPing(ctx, dest, t, jitter(2093, 0.09), 0.1, 0.042, 2.0, 0.5);
  }

  playVariantUnlockRun(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('variantUnlockRun', 120)) return;
    const t = ctx.currentTime;
    playChord(ctx, dest, t, [440, 554.37, 659.25, 880], 0.38, 0.055, 0.045, 2.0, 0.38);
  }

  playUltimateAwaken(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('ultimateAwaken', 200)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'sine', 110, 55, 0.55, 0.14);
    playChord(ctx, dest, t, [523.25, 659.25, 783.99, 1046.5, 1318.5], 0.65, 0.058, 0.05, 2.0, 0.45);
  }

  playVortexBinaryMerge(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('vortexBinaryMerge', 180)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'sine', 180, 26, 0.62, 0.19);
    glassPing(ctx, dest, t, 659.25, 0.42, 0.055, 1.5, 0.85);
    noiseBurst(ctx, dest, h.getNoiseBuffer(ctx), t, 'bandpass', 1200, 220, 1.3, 0.35, 0.1);
  }

  playVortexSupernova(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('vortexSupernova', 220)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'sine', 210, 24, 0.85, 0.22);
    noiseBurst(ctx, dest, h.getNoiseBuffer(ctx), t, 'lowpass', 3200, 280, 0.8, 0.6, 0.14);
    playChord(ctx, dest, t, [293.66, 440, 587.33, 880], 0.65, 0.05, 0.02, 2.41, 0.6);
  }

  playVortexWormhole(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('vortexWormhole', 140)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'sine', 260, 1240, 0.22, 0.05);
    toneSweep(ctx, dest, t + 0.11, 'sine', 1240, 190, 0.22, 0.045);
  }

  playDiapasonSilence(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('diapasonSilence', 160)) return;
    const t = ctx.currentTime;
    glassPing(ctx, dest, t, 392.0, 0.48, 0.065, 2.0, 0.35);
    toneSweep(ctx, dest, t, 'sine', 140, 42, 0.34, 0.11);
  }

  // ---------------------------------------------------------------------------
  // 2. Time Guardians, Enemies & Bosses (17 distinct procedural SFX)
  // ---------------------------------------------------------------------------

  playChronoSummon(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('chronoSummon', 180)) return;
    const t = ctx.currentTime;
    playChord(ctx, dest, t, [698.46, 1046.5, 1396.91], 0.32, 0.045, 0.04, 2.41, 0.55);
  }

  playChronoMiniSpawn(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('chronoMiniSpawn', 90)) return;
    const t = ctx.currentTime;
    glassPing(ctx, dest, t, jitter(2489, 0.1), 0.08, 0.032, 2.75, 0.4);
  }

  playChronoSniperLock(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('chronoSniperLock', 160)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'sine', 620, 1780, 0.22, 0.042);
  }

  playChronoSniperShot(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('chronoSniperShot', 120)) return;
    const t = ctx.currentTime;
    noiseBurst(ctx, dest, h.getNoiseBuffer(ctx), t, 'highpass', 2400, 900, 1.5, 0.11, 0.09);
    toneSweep(ctx, dest, t, 'triangle', 1280, 140, 0.13, 0.09);
  }

  playChronoBubble(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('chronoBubble', 240)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'sine', 520, 130, 0.4, 0.075);
    glassPing(ctx, dest, t, 440, 0.45, 0.04, 1.5, 0.2);
  }

  playChronoRewind(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('chronoRewind', 240)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'sawtooth', 180, 1480, 0.34, 0.055, 2200);
    playChord(ctx, dest, t + 0.05, [1318.5, 987.77, 659.25], 0.22, 0.04, 0.05, 2.0, 0.3);
  }

  playChronoPhaseDodge(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('chronoPhaseDodge', 100)) return;
    const t = ctx.currentTime;
    noiseBurst(ctx, dest, h.getNoiseBuffer(ctx), t, 'bandpass', 1200, 4200, 2.0, 0.1, 0.055);
    toneSweep(ctx, dest, t, 'sine', 420, 1460, 0.1, 0.05);
  }

  playChronoChargeTick(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('chronoChargeTick', 110)) return;
    const t = ctx.currentTime;
    glassPing(ctx, dest, t, 2637, 0.055, 0.03, 2.0, 0.25);
  }

  playArmorCrack(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('armorCrack', 85)) return;
    const t = ctx.currentTime;
    noiseBurst(ctx, dest, h.getNoiseBuffer(ctx), t, 'highpass', 1900, 4200, 1.8, 0.09, 0.07);
    glassPing(ctx, dest, t, jitter(1480, 0.09), 0.16, 0.045, 2.75, 0.6);
  }

  playTorusHeal(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('torusHeal', 260)) return;
    const t = ctx.currentTime;
    playChord(ctx, dest, t, [523.25, 659.25, 987.77], 0.36, 0.03, 0.05, 2.0, 0.15);
  }

  playOctaShieldUp(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('octaShieldUp', 180)) return;
    const t = ctx.currentTime;
    glassPing(ctx, dest, t, 659.25, 0.28, 0.055, 2.0, 0.5);
    toneSweep(ctx, dest, t, 'triangle', 160, 320, 0.18, 0.045);
  }

  playOctaShieldBlock(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('octaShieldBlock', 60)) return;
    const t = ctx.currentTime;
    glassPing(ctx, dest, t, jitter(1244.5, 0.06), 0.11, 0.045, 2.5, 0.6);
  }

  playPylonEnemyTesla(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('pylonEnemyTesla', 110)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'sawtooth', jitter(920, 0.12), jitter(240, 0.12), 0.09, 0.045, 1900);
  }

  playEliteKill(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('eliteKill', 110)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'sine', 150, 42, 0.28, 0.11);
    playChord(ctx, dest, t, [783.99, 1174.66, 1567.98], 0.28, 0.042, 0.025, 2.41, 0.45);
  }

  playBossTelegraph(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('bossTelegraph', 300)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'triangle', 110, 82.4, 0.55, 0.11, 460);
    glassPing(ctx, dest, t, 220, 0.5, 0.045, 1.5, 0.6);
  }

  playBossPhase(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('bossPhase', 350)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'sine', 90, 28, 0.7, 0.17);
    playChord(ctx, dest, t, [220, 329.63, 440, 659.25], 0.65, 0.052, 0.045, 2.0, 0.55);
  }

  playPlayerRevive(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('playerRevive', 350)) return;
    const t = ctx.currentTime;
    playChord(ctx, dest, t, [261.63, 392.0, 523.25, 659.25, 783.99, 1046.5], 0.75, 0.06, 0.055, 2.0, 0.35);
  }

  // ---------------------------------------------------------------------------
  // 3. UI, Missions, Merits & Rewards (13 distinct procedural UI chimes)
  // ---------------------------------------------------------------------------

  playUiHover(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('uiHover', 45)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'sine', jitter(1480, 0.04), 1080, 0.022, 0.018);
  }

  playUiModalOpen(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('uiModalOpen', 80)) return;
    const t = ctx.currentTime;
    playChord(ctx, dest, t, [523.25, 783.99], 0.18, 0.04, 0.032, 2.0, 0.2);
  }

  playUiModalClose(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('uiModalClose', 80)) return;
    const t = ctx.currentTime;
    playChord(ctx, dest, t, [659.25, 440], 0.15, 0.034, 0.028, 2.0, 0.15);
  }

  playUiError(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('uiError', 120)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'triangle', 196, 155, 0.09, 0.065, 520);
    toneSweep(ctx, dest, t + 0.085, 'triangle', 155, 110, 0.13, 0.065, 440);
  }

  playUiConfirm(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('uiConfirm', 80)) return;
    const t = ctx.currentTime;
    playChord(ctx, dest, t, [659.25, 987.77], 0.22, 0.048, 0.038, 2.0, 0.22);
  }

  playTreeBuyVariant(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('treeBuyVariant', 120)) return;
    const t = ctx.currentTime;
    playChord(ctx, dest, t, [440, 554.37, 659.25, 880], 0.34, 0.052, 0.042, 2.0, 0.35);
  }

  playTreeBuyUltimate(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('treeBuyUltimate', 180)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'sine', 130.8, 65.4, 0.45, 0.11);
    playChord(ctx, dest, t, [523.25, 659.25, 783.99, 1046.5, 1567.98], 0.6, 0.058, 0.048, 2.0, 0.42);
  }

  playTreeMasteryUp(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('treeMasteryUp', 90)) return;
    const t = ctx.currentTime;
    playChord(ctx, dest, t, [587.33, 739.99, 880, 1174.66], 0.26, 0.044, 0.032, 2.0, 0.25);
  }

  playMissionComplete(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('missionComplete', 250)) return;
    const t = ctx.currentTime;
    playChord(ctx, dest, t, [523.25, 659.25, 783.99, 1046.5], 0.52, 0.06, 0.065, 2.0, 0.32);
  }

  playTierAdvance(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('tierAdvance', 300)) return;
    const t = ctx.currentTime;
    toneSweep(ctx, dest, t, 'sine', 110, 55, 0.7, 0.12);
    playChord(ctx, dest, t, [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.5], 0.78, 0.055, 0.055, 2.0, 0.38);
  }

  playCodexClaim(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('codexClaim', 120)) return;
    const t = ctx.currentTime;
    playChord(ctx, dest, t, [783.99, 1046.5, 1567.98], 0.34, 0.045, 0.042, 2.41, 0.28);
  }

  playMeritSocket(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('meritSocket', 80)) return;
    const t = ctx.currentTime;
    glassPing(ctx, dest, t, 880, 0.14, 0.05, 2.0, 0.45);
    toneSweep(ctx, dest, t, 'triangle', 320, 640, 0.08, 0.04);
  }

  playMeritUnsocket(ctx: AudioContext, dest: AudioNode, h: SoundBankHelpers): void {
    if (!h.canPlay('meritUnsocket', 80)) return;
    const t = ctx.currentTime;
    glassPing(ctx, dest, t, 660, 0.12, 0.04, 1.5, 0.25);
    toneSweep(ctx, dest, t, 'triangle', 540, 260, 0.08, 0.035);
  }
}

// -----------------------------------------------------------------------------
// 4. Evolving Ambient Soundscapes for All 6 Arenas
// -----------------------------------------------------------------------------

export type AmbientArenaId =
  | 'base'
  | 'fog_desert'
  | 'abyss'
  | 'colossal_island'
  | 'columns_zone'
  | 'hourglass_sanctum'
  | 'menu';

interface ArenaAmbientProfile {
  freqs: number[];
  types: OscillatorType[];
  filterFreq: number;
  filterQ: number;
  lfoRate: number;
  lfoDepth: number;
  gain: number;
  noiseGain: number;
  noiseFreq: number;
  tickFreq?: number;
  tickIntervalMs?: number;
}

const ARENA_AMBIENT_PROFILES: Record<AmbientArenaId, ArenaAmbientProfile> = {
  menu: {
    freqs: [110, 164.81, 220.4],
    types: ['sine', 'sine', 'triangle'],
    filterFreq: 540,
    filterQ: 0.7,
    lfoRate: 0.08,
    lfoDepth: 110,
    gain: 0.022,
    noiseGain: 0.002,
    noiseFreq: 680,
  },
  base: {
    // Cube Realm: pure geometric crystalline hum
    freqs: [130.81, 196.0, 261.9],
    types: ['sine', 'sine', 'triangle'],
    filterFreq: 680,
    filterQ: 0.9,
    lfoRate: 0.11,
    lfoDepth: 140,
    gain: 0.028,
    noiseGain: 0.0025,
    noiseFreq: 950,
  },
  fog_desert: {
    // Tetrahedron City: filtered mineral wind & harmonic echoes
    freqs: [146.83, 220.0, 294.2],
    types: ['triangle', 'sine', 'sine'],
    filterFreq: 760,
    filterQ: 1.6,
    lfoRate: 0.09,
    lfoDepth: 260,
    gain: 0.025,
    noiseGain: 0.009,
    noiseFreq: 820,
  },
  abyss: {
    // Torus Arena: deep hollow circular resonance
    freqs: [65.41, 98.0, 131.2],
    types: ['sine', 'triangle', 'sine'],
    filterFreq: 360,
    filterQ: 1.2,
    lfoRate: 0.07,
    lfoDepth: 95,
    gain: 0.036,
    noiseGain: 0.004,
    noiseFreq: 320,
  },
  colossal_island: {
    // Octahedron Citadel: deep architectural chords & metallic sheen
    freqs: [92.5, 138.59, 185.4, 277.18],
    types: ['triangle', 'sine', 'sine', 'sine'],
    filterFreq: 620,
    filterQ: 1.0,
    lfoRate: 0.06,
    lfoDepth: 150,
    gain: 0.025,
    noiseGain: 0.003,
    noiseFreq: 1200,
  },
  columns_zone: {
    // The Pylons: soft electromagnetic hum & muffled static
    freqs: [82.41, 123.47, 165.0],
    types: ['sawtooth', 'sine', 'triangle'],
    filterFreq: 420,
    filterQ: 2.1,
    lfoRate: 0.14,
    lfoDepth: 180,
    gain: 0.022,
    noiseGain: 0.0055,
    noiseFreq: 1450,
  },
  hourglass_sanctum: {
    // Time Guardians: glassy harmonic drift + slow discreet crystalline clock tick
    freqs: [116.54, 174.61, 233.4, 349.23],
    types: ['sine', 'sine', 'triangle', 'sine'],
    filterFreq: 880,
    filterQ: 1.3,
    lfoRate: 0.08,
    lfoDepth: 210,
    gain: 0.024,
    noiseGain: 0.003,
    noiseFreq: 1800,
    tickFreq: 2093.0,
    tickIntervalMs: 1450,
  },
};

export class AmbientEngine {
  private currentArena: AmbientArenaId | null = null;
  private ducked = false;
  private activeNodes: {
    env: GainNode;
    oscs: OscillatorNode[];
    lfo: OscillatorNode;
    noise?: AudioBufferSourceNode;
  } | null = null;
  private tickTimer: number | null = null;

  private clearTick(): void {
    if (this.tickTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  stop(ctx?: AudioContext | null): void {
    this.clearTick();
    if (!this.activeNodes) return;
    const prev = this.activeNodes;
    this.activeNodes = null;
    this.currentArena = null;
    const now = ctx?.currentTime ?? 0;
    try {
      if (ctx) {
        prev.env.gain.cancelScheduledValues(now);
        prev.env.gain.setTargetAtTime(0.0001, now, 0.25);
      }
      const stopAt = now + 0.9;
      for (const o of prev.oscs) {
        try {
          o.stop(stopAt);
        } catch {
          // ignore
        }
      }
      try {
        prev.lfo.stop(stopAt);
      } catch {
        // ignore
      }
      try {
        prev.noise?.stop(stopAt);
      } catch {
        // ignore
      }
    } catch {
      // ignore teardown errors
    }
  }

  setDucked(ctx: AudioContext | null, ducked: boolean): void {
    this.ducked = ducked;
    if (!ctx || !this.activeNodes || !this.currentArena) return;
    const profile = ARENA_AMBIENT_PROFILES[this.currentArena];
    const target = profile.gain * (ducked ? 0.35 : 1.0);
    this.activeNodes.env.gain.setTargetAtTime(target, ctx.currentTime, 0.25);
  }

  startArena(
    ctx: AudioContext,
    dest: AudioNode,
    noiseBuffer: AudioBuffer,
    arenaId: AmbientArenaId
  ): void {
    if (this.currentArena === arenaId && this.activeNodes) return;
    this.stop(ctx);
    this.currentArena = arenaId;
    const profile = ARENA_AMBIENT_PROFILES[arenaId];
    const now = ctx.currentTime;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    const targetGain = profile.gain * (this.ducked ? 0.35 : 1.0);
    env.gain.setTargetAtTime(targetGain, now, 0.55);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(profile.filterFreq, now);
    filter.Q.setValueAtTime(profile.filterQ, now);

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(profile.lfoRate, now);
    lfoGain.gain.setValueAtTime(profile.lfoDepth, now);
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start(now);

    const oscs: OscillatorNode[] = [];
    for (let i = 0; i < profile.freqs.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = profile.types[i] ?? 'sine';
      osc.frequency.setValueAtTime(profile.freqs[i], now);
      osc.connect(filter);
      osc.start(now);
      oscs.push(osc);
    }

    let noise: AudioBufferSourceNode | undefined;
    if (profile.noiseGain > 0) {
      noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;
      const nFilt = ctx.createBiquadFilter();
      nFilt.type = 'bandpass';
      nFilt.frequency.setValueAtTime(profile.noiseFreq, now);
      nFilt.Q.setValueAtTime(0.9, now);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(profile.noiseGain / Math.max(0.001, profile.gain), now);
      noise.connect(nFilt);
      nFilt.connect(nGain);
      nGain.connect(env);
      noise.start(now);
    }

    filter.connect(env);
    env.connect(dest);
    this.activeNodes = { env, oscs, lfo, noise };

    if (profile.tickFreq && profile.tickIntervalMs && typeof window !== 'undefined') {
      const f = profile.tickFreq;
      this.tickTimer = window.setInterval(() => {
        if (ctx.state !== 'running' || !this.activeNodes) return;
        const tt = ctx.currentTime;
        glassPing(ctx, env, tt, jitter(f, 0.015), 0.14, this.ducked ? 0.14 : 0.28, 2.0, 0.25);
      }, profile.tickIntervalMs);
    }
  }
}
