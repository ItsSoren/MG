import * as THREE from 'three';

/**
 * Pre-bakes the multi-layer optical starburst, anamorphic streak, chromatic halo rings,
 * and aperture ghosts into a single RGBA texture so Low/Medium GPUs render rich optical
 * light halos with 1 texture fetch instead of heavy per-pixel trigonometry & exponentials.
 *
 * Channel layout:
 *  - R: Incandescent core + 32-ray radial starburst
 *  - G: Sharp horizontal anamorphic streak
 *  - B: Chromatic halo rings + aperture ghosts
 *  - A: Smooth circular fade mask
 */
export function bakeOpticalFlareTexture(size = 512): THREE.DataTexture | THREE.CanvasTexture {
  const data = new Uint8Array(size * size * 4);
  const invHalf = 2 / (size - 1);

  for (let y = 0; y < size; y++) {
    const py = y * invHalf - 1;
    const absPy = Math.abs(py);
    const py2 = py * py;
    for (let x = 0; x < size; x++) {
      const px = x * invHalf - 1;
      const absPx = Math.abs(px);
      const r2 = px * px + py2;
      const r = Math.sqrt(r2);
      const idx = (y * size + x) * 4;

      if (r >= 1.0) {
        data[idx] = 0;
        data[idx + 1] = 0;
        data[idx + 2] = 0;
        data[idx + 3] = 0;
        continue;
      }

      const ang = Math.atan2(py, px);

      // 1. Incandescent core + 32-ray volumetric starburst
      const core = Math.exp(-r2 * 22.0) * 1.45 + Math.exp(-r * 5.5) * 0.55;
      const c16 = Math.abs(Math.cos(ang * 16.0));
      const s32 = Math.abs(Math.sin(ang * 32.0));
      const c8 = Math.abs(Math.cos(ang * 8.0));
      const rays1 = Math.pow(c16, 12.0) * 0.72;
      const rays2 = Math.pow(s32, 16.0) * 0.42;
      const rays3 = Math.pow(c8, 6.0) * 0.52;
      const starburst = (rays1 + rays2 + rays3) * Math.exp(-r * 2.5);
      const chR = Math.min(1.0, (core + starburst) * 0.62);

      // 2. Sharp horizontal anamorphic streak
      const anamorph = Math.exp(-absPy * 42.0) * Math.exp(-absPx * 0.55) * 1.25;
      const chG = Math.min(1.0, anamorph * 0.8);

      // 3. Prismatic halo rings + optical aperture ghosts
      const dHalo1 = Math.abs(r - 0.44);
      const halo1 = dHalo1 < 0.055 ? (1 - dHalo1 / 0.055) * (1 - dHalo1 / 0.055) * 0.48 : 0;
      const dHalo2 = Math.abs(r - 0.72);
      const halo2 = dHalo2 < 0.075 ? (1 - dHalo2 / 0.075) * (1 - dHalo2 / 0.075) * 0.28 : 0;

      const g1x = px + 0.46;
      const g1y = py - 0.01;
      const dG1 = Math.sqrt(g1x * g1x + g1y * g1y);
      const ghost1 = dG1 < 0.12 ? (1 - dG1 / 0.12) * 0.42 : 0;

      const g2x = px - 0.56;
      const g2y = py + 0.02;
      const dG2 = Math.sqrt(g2x * g2x + g2y * g2y);
      const ghost2 = dG2 < 0.085 ? (1 - dG2 / 0.085) * 0.30 : 0;

      const chB = Math.min(1.0, halo1 + halo2 + ghost1 + ghost2);

      // 4. Smooth radial edge mask (matches smoothstep(1.0, 0.28, r))
      const tMask = Math.max(0, Math.min(1, (1.0 - r) / (1.0 - 0.28)));
      const mask = tMask * tMask * (3 - 2 * tMask);

      data[idx] = Math.round(chR * 255);
      data[idx + 1] = Math.round(chG * 255);
      data[idx + 2] = Math.round(chB * 255);
      data[idx + 3] = Math.round(mask * 255);
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function tileHash(x: number, y: number, period: number, seed: number): number {
  const wx = ((x % period) + period) % period;
  const wy = ((y % period) + period) % period;
  const n = Math.sin(wx * 127.1 + wy * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function tileNoise(u: number, v: number, freq: number, seed: number): number {
  const x = u * freq;
  const y = v * freq;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = tileHash(ix, iy, freq, seed);
  const b = tileHash(ix + 1, iy, freq, seed);
  const c = tileHash(ix, iy + 1, freq, seed);
  const d = tileHash(ix + 1, iy + 1, freq, seed);
  const ab = a + (b - a) * sx;
  const cd = c + (d - c) * sx;
  return ab + (cd - ab) * sy;
}

/**
 * Pre-bakes a seamless tileable 2-channel procedural noise texture for the atmospheric fog
 * plane so Low/Medium GPUs sample rich drifting cloud wisps in 2 texture taps instead of
 * running multi-octave Perlin FBM per fragment.
 */
export function bakeFogNoiseTexture(size = 256): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const nLow =
        tileNoise(u, v, 4, 1.3) * 0.65 +
        tileNoise(u, v, 8, 5.7) * 0.35;
      const nHigh =
        tileNoise(u, v, 8, 11.1) * 0.55 +
        tileNoise(u, v, 16, 19.4) * 0.30 +
        tileNoise(u, v, 32, 27.8) * 0.15;

      const idx = (y * size + x) * 4;
      const rByte = Math.round(Math.max(0, Math.min(1, nLow)) * 255);
      const gByte = Math.round(Math.max(0, Math.min(1, nHigh)) * 255);
      data[idx] = rByte;
      data[idx + 1] = gByte;
      data[idx + 2] = Math.round((rByte + gByte) * 0.5);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}
