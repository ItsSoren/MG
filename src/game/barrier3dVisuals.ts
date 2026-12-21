import * as T from 'three';
import type { Barrier3DSystem } from './barrier3d';

// Pre-allocated math helpers (zero GC in render loop)
const _color = new T.Color();
const MAX_BARRIER_WALLS = 28;
const MAX_PRISM_LINKS = 24;

interface WallVisualItem {
  root: T.Group;
  wallPivot: T.Group;
  bodyMesh: T.Mesh;
  innerCoreMesh: T.Mesh;
  rimLines: T.LineSegments;
  damageCrackLines: T.LineSegments;
  baseFissureMesh: T.Mesh;
  crackLines: T.LineSegments;
  builtKey: string;
  bodyGeo: T.BufferGeometry | null;
  coreGeo: T.BufferGeometry | null;
  rimGeo: T.BufferGeometry | null;
  damageCrackGeo: T.BufferGeometry | null;
  fissureGeo: T.BufferGeometry | null;
  crackGeo: T.BufferGeometry | null;
}

interface LinkBeamVisual {
  group: T.Group;
  hQuad: T.Mesh;
  vQuad: T.Mesh;
}

const BARRIER_SPECTRUM_GLSL = `
  vec3 barrierSpectrum(float u) {
    vec3 c0 = vec3(1.00, 0.24, 0.36);
    vec3 c1 = vec3(1.00, 0.68, 0.16);
    vec3 c2 = vec3(0.98, 0.95, 0.38);
    vec3 c3 = vec3(0.18, 0.94, 0.78);
    vec3 c4 = vec3(0.20, 0.74, 1.00);
    vec3 c5 = vec3(0.66, 0.40, 1.00);
    float f = fract(u) * 6.0;
    if (f < 1.0) return mix(c0, c1, smoothstep(0.0, 1.0, f));
    if (f < 2.0) return mix(c1, c2, smoothstep(1.0, 2.0, f));
    if (f < 3.0) return mix(c2, c3, smoothstep(2.0, 3.0, f));
    if (f < 4.0) return mix(c3, c4, smoothstep(3.0, 4.0, f));
    if (f < 5.0) return mix(c4, c5, smoothstep(4.0, 5.0, f));
    return mix(c5, c0, smoothstep(5.0, 6.0, f));
  }
`;

/**
 * Builds true-proportion faceted crystalline prism monolith geometry:
 * - Outer chamfered optical crystal slab with UV-friendly world/local coordinates
 * - Recessed inner incandescent plasma core sheet for volumetric depth
 * - Architectural silhouette edges
 * - Glowing ground fissure trench footprint beneath the wall base
 * - Radiating seismic ground cracks
 */
function buildWallSlotGeometries(
  length: number,
  height: number,
  thick: number
): {
  bodyGeo: T.BufferGeometry;
  coreGeo: T.BufferGeometry;
  rimGeo: T.BufferGeometry;
  damageCrackGeo: T.BufferGeometry;
  fissureGeo: T.BufferGeometry;
  crackGeo: T.BufferGeometry;
} {
  const hw = Math.max(0.4, length * 0.5);
  const ht = Math.max(0.11, thick * 0.5);
  const ch = Math.min(ht * 0.62, hw * 0.18, 0.095);

  const footprint = new T.Shape();
  footprint.moveTo(-hw + ch, -ht);
  footprint.lineTo(hw - ch, -ht);
  footprint.lineTo(hw, -ht + ch);
  footprint.lineTo(hw, ht - ch);
  footprint.lineTo(hw - ch, ht);
  footprint.lineTo(-hw + ch, ht);
  footprint.lineTo(-hw, ht - ch);
  footprint.lineTo(-hw, -ht + ch);
  footprint.closePath();

  const bevelT = Math.min(0.075, height * 0.055);
  const bevelS = Math.min(0.036, ht * 0.24);
  const bodyGeo = new T.ExtrudeGeometry(footprint, {
    depth: Math.max(0.25, height - bevelT * 2),
    steps: 1,
    bevelEnabled: true,
    bevelThickness: bevelT,
    bevelSize: bevelS,
    bevelSegments: 1,
  });
  bodyGeo.rotateX(-Math.PI / 2);
  bodyGeo.translate(0, bevelT, 0);
  bodyGeo.computeVertexNormals();

  // Inner floating holographic diffraction core plane centered inside the slab
  const coreGeo = new T.PlaneGeometry(Math.max(0.3, length - 0.16), Math.max(0.2, height - 0.14));
  coreGeo.translate(0, height * 0.5, 0);

  // Sharp outer architectural silhouette frame
  const rimGeo = new T.EdgesGeometry(bodyGeo, 32);

  // Glowing ground fissure pad running directly underneath the barrier footprint
  const fissureGeo = new T.PlaneGeometry(length + 1.35, Math.max(1.35, thick * 3.8));
  fissureGeo.rotateX(-Math.PI / 2);
  fissureGeo.translate(0, 0.045, 0);

  // Jagged ground stress fractures radiating outward from the wall seam
  const cracks: number[] = [];
  const pushSeg = (x0: number, z0: number, x1: number, z1: number) => {
    cracks.push(x0, 0.05, z0, x1, 0.05, z1);
  };

  const countPerSide = Math.max(5, Math.min(8, Math.round(length * 1.2)));
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < countPerSide; i++) {
      const frac = countPerSide > 1 ? i / (countPerSide - 1) - 0.5 : 0;
      const seed = (i + 1) * 1.73 + (side > 0 ? 4.1 : 0.9);
      const jitterX = Math.sin(seed * 7.1) * (length / countPerSide) * 0.22;
      const bx = frac * (length * 0.88) + jitterX;
      const bz = side * (ht + 0.02);

      const midLen = 0.45 + (Math.sin(seed * 3.7) * 0.5 + 0.5) * 0.38;
      const midDrift = Math.cos(seed * 5.3) * 0.28;
      const mx = bx + midDrift;
      const mz = bz + side * midLen;
      pushSeg(bx, bz, mx, mz);

      const tipLen = 0.52 + (Math.cos(seed * 9.1) * 0.5 + 0.5) * 0.62;
      const tipDrift = Math.sin(seed * 11.4) * 0.34;
      const tx = mx + tipDrift;
      const tz = mz + side * tipLen;
      pushSeg(mx, mz, tx, tz);

      if (i % 2 === 0) {
        const forkSign = i % 4 === 0 ? 1 : -1;
        pushSeg(mx, mz, mx + forkSign * 0.34 + tipDrift * 0.3, mz + side * (tipLen * 0.64));
      }
    }
  }
  for (let endSign = -1; endSign <= 1; endSign += 2) {
    const ex = endSign * (hw + 0.02);
    pushSeg(ex, 0, ex + endSign * 0.56, endSign * 0.2);
    pushSeg(ex + endSign * 0.56, endSign * 0.2, ex + endSign * 1.12, -endSign * 0.16);
  }

  const crackGeo = new T.BufferGeometry();
  crackGeo.setAttribute('position', new T.Float32BufferAttribute(cracks, 3));

  // Progressive crystalline stress-fracture web across BOTH faces of the barrier slab (revealed via drawRange as HP drops)
  const dmgCracks: number[] = [];
  const pushFaceCrack = (x0: number, y0: number, x1: number, y1: number) => {
    const zOff = ht + 0.025;
    dmgCracks.push(x0, y0, zOff, x1, y1, zOff);
    dmgCracks.push(x0, y0, -zOff, x1, y1, -zOff);
  };
  const centers = [
    { cx: 0, cy: height * 0.52 },
    { cx: -hw * 0.48, cy: height * 0.42 },
    { cx: hw * 0.48, cy: height * 0.58 },
  ];
  for (let c = 0; c < centers.length; c++) {
    const { cx, cy } = centers[c];
    for (let ray = 0; ray < 5; ray++) {
      const ang = (ray / 5) * Math.PI * 2 + c * 0.55;
      const r1 = Math.min(hw * 0.45, height * 0.24) * (0.65 + (ray % 2) * 0.35);
      const mx = Math.max(-hw + 0.08, Math.min(hw - 0.08, cx + Math.cos(ang) * r1));
      const my = Math.max(0.12, Math.min(height - 0.12, cy + Math.sin(ang) * r1));
      pushFaceCrack(cx, cy, mx, my);
      const ang2 = ang + (ray % 2 === 0 ? 0.38 : -0.34);
      const r2 = r1 * 0.9;
      const tx = Math.max(-hw + 0.06, Math.min(hw - 0.06, mx + Math.cos(ang2) * r2));
      const ty = Math.max(0.1, Math.min(height - 0.1, my + Math.sin(ang2) * r2));
      pushFaceCrack(mx, my, tx, ty);
    }
  }
  const damageCrackGeo = new T.BufferGeometry();
  damageCrackGeo.setAttribute('position', new T.Float32BufferAttribute(dmgCracks, 3));

  return { bodyGeo, coreGeo, rimGeo, damageCrackGeo, fissureGeo, crackGeo };
}

/**
 * HDR Hard-Light Crystal Barrier Shell:
 * Features holographic hex/chevron optical lattice, blazing Fresnel prismatic edges,
 * incandescent upper/lower plasma rails, and surging refraction caustics.
 */
function createBarrierShellMaterial(): T.ShaderMaterial {
  return new T.ShaderMaterial({
    uniforms: T.UniformsUtils.merge([
      T.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uEnergyColor: { value: new T.Color(0xffffff) },
        uHasTint: { value: 0 },
      },
    ]),
    fog: true,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: T.DoubleSide,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vNormalView = normalize(normalMatrix * normal);
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPosition.xyz;
        vec4 mvPosition = viewMatrix * worldPosition;
        vViewPos = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;

      ${BARRIER_SPECTRUM_GLSL}

      // Crisp hexagonal lattice distance for crystalline force-field diffraction
      float hexGrid(vec2 p) {
        p *= 1.85;
        vec2 r = vec2(1.0, 1.7320508);
        vec2 h = r * 0.5;
        vec2 a = mod(p, r) - h;
        vec2 b = mod(p - h, r) - h;
        vec2 gv = dot(a, a) < dot(b, b) ? a : b;
        float eDist = max(abs(gv.x), dot(abs(gv), normalize(r)));
        return smoothstep(0.42, 0.495, eDist);
      }

      void main() {
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewPos);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 1.9);

        // Normalized height approximation (standard 3.25..4.1u walls)
        float hFrac = clamp(vLocalPos.y / 3.45, 0.0, 1.0);

        // Holographic hex grid + sweeping diagonal energy chevrons
        float hexLine = hexGrid(vec2(vLocalPos.x, vLocalPos.y));
        float scanWave = pow(0.5 + 0.5 * sin(vLocalPos.y * 5.2 - uTime * 6.8 + abs(vLocalPos.x) * 0.9), 4.0);
        float pulseArc = pow(0.5 + 0.5 * sin(vLocalPos.x * 2.8 - uTime * 5.2 + vLocalPos.y * 1.8), 6.0);

        // Glowing top plasma crest & rooted bottom energy weld
        float baseWeld = exp(-vLocalPos.y * 2.4) * 1.15;
        float topCrest = smoothstep(0.84, 0.99, hFrac) * 0.95;

        // Chromatic optical dispersion spectrum
        float iridCoord =
          dot(N, vec3(0.6, 0.5, -0.4)) * 0.65 +
          vWorldPos.x * 0.075 +
          vWorldPos.z * 0.075 +
          vLocalPos.y * 0.24 -
          uTime * 0.32;
        vec3 prismCol = barrierSpectrum(iridCoord);
        vec3 energyTint = mix(prismCol, mix(prismCol, uEnergyColor * 1.22, 0.58), uHasTint);

        // Dark architectural glass body so HDR highlights and prism edges pop sharply on light concrete!
        vec3 deepGlass = mix(vec3(0.08, 0.11, 0.17), energyTint * 0.32, 0.42);
        vec3 lightDir = normalize(vec3(0.45, 0.85, 0.38));
        vec3 H = normalize(lightDir + V);
        float spec = pow(max(dot(N, H), 0.0), 28.0);

        vec3 col = mix(deepGlass, energyTint * 1.02, clamp(fresnel * 0.74 + hexLine * 0.44 + scanWave * 0.30, 0.0, 1.0));
        col += energyTint * (baseWeld * 0.62 + topCrest * 0.50 + pulseArc * 0.30 + spec * 0.48);
        col += vec3(1.0, 0.99, 0.95) * (pow(fresnel, 2.2) * 0.42 + baseWeld * 0.28 + topCrest * 0.30 + spec * 0.40 + hexLine * scanWave * 0.32);
        col = min(col, vec3(1.05));

        float alpha = clamp(
          0.32 +
            fresnel * 0.38 +
            hexLine * 0.26 +
            baseWeld * 0.28 +
            topCrest * 0.26 +
            scanWave * 0.14 +
            spec * 0.20,
          0.26,
          0.78
        );
        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }
    `,
  });
}

/**
 * Recessed additive plasma energy sheet inside the crystal slab:
 * creates glowing kinetic light shafts and surging core energy visible from any camera angle.
 */
function createBarrierCoreMaterial(): T.ShaderMaterial {
  return new T.ShaderMaterial({
    uniforms: T.UniformsUtils.merge([
      T.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uEnergyColor: { value: new T.Color(0xffffff) },
        uHasTint: { value: 0 },
      },
    ]),
    fog: true,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      ${BARRIER_SPECTRUM_GLSL}

      void main() {
        float xEdge = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
        float yEdge = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);

        // Rising volumetric light curtains + crisp energy rails at top & bottom
        float pillarA = 0.5 + 0.5 * sin(vUv.x * 26.0 - uTime * 2.4);
        float pillarB = 0.5 + 0.5 * sin(vUv.x * 58.0 + uTime * 3.8 + vUv.y * 4.0);
        float pillars = pow(clamp(pillarA * 0.6 + pillarB * 0.45, 0.0, 1.0), 2.2);

        float horizSweep = exp(-pow(fract(vUv.y * 1.5 - uTime * 0.85) - 0.5, 2.0) * 90.0);
        float railBot = exp(-vUv.y * 11.0);
        float railTop = exp(-(1.0 - vUv.y) * 14.0);
        float diagChev = pow(0.5 + 0.5 * sin((abs(vUv.x - 0.5) * 14.0 - vUv.y * 7.0 + uTime * 5.0)), 6.0) * 0.55;

        vec3 prism = barrierSpectrum(vUv.x * 1.15 - vUv.y * 0.45 - uTime * 0.45);
        vec3 tint = mix(prism, mix(prism, uEnergyColor * 1.02, 0.55), uHasTint) * 0.88;

        float luma = railBot * 0.72 + railTop * 0.64 + pillars * 0.42 + horizSweep * 0.52 + diagChev * 0.75;
        vec3 col = tint * luma + vec3(1.0, 0.98, 0.92) * (railBot * 0.30 + railTop * 0.26 + horizSweep * 0.24);
        float alpha = clamp(luma * 0.34 * xEdge * yEdge, 0.0, 0.44);
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }
    `,
  });
}

/**
 * Incandescent glowing prismatic architectural frame along every chamfered bevel.
 */
function createBarrierRimMaterial(): T.ShaderMaterial {
  return new T.ShaderMaterial({
    uniforms: T.UniformsUtils.merge([
      T.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uEnergyColor: { value: new T.Color(0x0e0e10) },
        uHasTint: { value: 0 },
      },
    ]),
    fog: true,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;
      varying vec3 vWorldPos;

      ${BARRIER_SPECTRUM_GLSL}

      void main() {
        float phase = vWorldPos.x * 0.28 + vWorldPos.z * 0.24 + vWorldPos.y * 0.42 - uTime * 0.95;
        float glint = smoothstep(0.25, 0.95, 0.5 + 0.5 * sin(phase * 3.2));
        vec3 ink = vec3(0.048, 0.052, 0.072);
        vec3 prism = barrierSpectrum(phase * 0.25) * 1.05;
        vec3 energy = mix(prism, mix(prism, uEnergyColor * 1.05, 0.55), uHasTint);
        vec3 col = mix(ink, energy, 0.42 + glint * 0.50);
        col += vec3(1.0, 0.98, 0.94) * pow(glint, 3.0) * 0.35;
        gl_FragColor = vec4(col, 0.88);
        #include <fog_fragment>
      }
    `,
  });
}

/**
 * Glowing ground fissure trench anchored beneath each Barrier 3D slab:
 * erupts brightly during rise and stays as a sleek obsidian-and-plasma energy seam on the floor.
 */
function createBarrierBaseFissureMaterial(): T.ShaderMaterial {
  return new T.ShaderMaterial({
    uniforms: T.UniformsUtils.merge([
      T.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uEnergyColor: { value: new T.Color(0xffffff) },
        uHasTint: { value: 0 },
      },
    ]),
    fog: true,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    side: T.DoubleSide,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;
      varying vec2 vUv;

      ${BARRIER_SPECTRUM_GLSL}

      void main() {
        float ax = abs(vUv.x - 0.5) * 2.0;
        float az = abs(vUv.y - 0.5) * 2.0;
        float endCap = 1.0 - smoothstep(0.76, 1.0, ax);

        float obsidianSlot = (1.0 - smoothstep(0.20, 0.34, az)) * endCap;
        float plasmaCore = exp(-az * az * 26.0) * endCap;
        float outerGlow = exp(-az * az * 5.2) * endCap * 0.48;
        float surge = 0.82 + 0.18 * sin(vUv.x * 22.0 - uTime * 8.0);

        vec3 prism = barrierSpectrum(vUv.x * 1.25 - uTime * 0.55) * 1.05;
        vec3 energy = mix(prism, mix(prism, uEnergyColor * 1.05, 0.55), uHasTint);

        vec3 col = mix(energy * 0.85, vec3(0.035, 0.038, 0.052), obsidianSlot * 0.85);
        col = mix(col, energy * 1.05 * surge, clamp(plasmaCore * 1.0, 0.0, 1.0));
        col += vec3(1.0, 0.98, 0.94) * exp(-az * az * 68.0) * endCap * 0.48;
        col = min(col, vec3(1.05));

        float alpha = clamp(obsidianSlot * 0.82 + plasmaCore * 0.78 + outerGlow, 0.0, 0.88);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }
    `,
  });
}

/**
 * Volumetric HDR optical laser ribbon connecting adjacent Prism Cage walls.
 */
function createPrismLinkMaterial(): T.ShaderMaterial {
  return new T.ShaderMaterial({
    uniforms: T.UniformsUtils.merge([
      T.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uEnergyColor: { value: new T.Color(0x67e8f9) },
        uHasTint: { value: 0 },
      },
    ]),
    fog: true,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;
      varying vec2 vUv;

      ${BARRIER_SPECTRUM_GLSL}

      void main() {
        float across = abs(vUv.y - 0.5) * 2.0;
        float core = exp(-across * across * 32.0);
        float corona = exp(-across * across * 4.2);
        float surge = 0.78 + 0.22 * sin(vUv.x * 28.0 - uTime * 18.0);
        float endFade = smoothstep(0.0, 0.05, vUv.x) * smoothstep(1.0, 0.95, vUv.x);

        vec3 prism = barrierSpectrum(vUv.x * 1.4 - uTime * 0.9);
        vec3 baseCol = mix(mix(vec3(0.32, 0.90, 1.0), prism, 0.48), uEnergyColor * 1.0, uHasTint);
        vec3 col = baseCol * corona * 0.88 * surge + vec3(1.0, 0.98, 0.94) * core * 0.82;
        float alpha = clamp((core * 0.56 + corona * 0.38) * endFade, 0.0, 0.50);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }
    `,
  });
}

export class Barrier3DVisuals {
  readonly group = new T.Group();
  private items: WallVisualItem[] = [];
  private linkBeams: LinkBeamVisual[] = [];
  private emptyGeo = new T.BufferGeometry();
  private linkQuadGeo: T.PlaneGeometry;
  private bodyMat: T.ShaderMaterial;
  private coreMat: T.ShaderMaterial;
  private rimMat: T.ShaderMaterial;
  private fissureMat: T.ShaderMaterial;
  private crackMat: T.LineBasicMaterial;
  private damageCrackMat: T.LineBasicMaterial;
  private linkMat: T.ShaderMaterial;

  constructor(private readonly scene: T.Scene) {
    this.group.name = 'barrier3d_visuals';

    this.bodyMat = createBarrierShellMaterial();
    this.coreMat = createBarrierCoreMaterial();
    this.rimMat = createBarrierRimMaterial();
    this.fissureMat = createBarrierBaseFissureMaterial();
    this.crackMat = new T.LineBasicMaterial({
      color: 0x0e0e10,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.damageCrackMat = new T.LineBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.50,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    this.linkMat = createPrismLinkMaterial();

    // Unit-length crossed laser beam quad along +X (width scaled by link length, thickness ~0.54u)
    this.linkQuadGeo = new T.PlaneGeometry(1, 0.54);

    for (let i = 0; i < MAX_BARRIER_WALLS; i++) {
      const root = new T.Group();
      root.visible = false;
      const wallPivot = new T.Group();

      const bodyMesh = new T.Mesh(this.emptyGeo, this.bodyMat);
      bodyMesh.castShadow = false;
      bodyMesh.receiveShadow = false;
      bodyMesh.renderOrder = 4;

      const innerCoreMesh = new T.Mesh(this.emptyGeo, this.coreMat);
      innerCoreMesh.castShadow = false;
      innerCoreMesh.receiveShadow = false;
      innerCoreMesh.renderOrder = 5;

      const rimLines = new T.LineSegments(this.emptyGeo, this.rimMat);
      rimLines.renderOrder = 6;

      const damageCrackLines = new T.LineSegments(this.emptyGeo, this.damageCrackMat);
      damageCrackLines.visible = false;
      damageCrackLines.renderOrder = 7;
      wallPivot.add(bodyMesh, innerCoreMesh, rimLines, damageCrackLines);

      const baseFissureMesh = new T.Mesh(this.emptyGeo, this.fissureMat);
      baseFissureMesh.renderOrder = 2;

      const crackLines = new T.LineSegments(this.emptyGeo, this.crackMat);
      crackLines.visible = false;
      crackLines.renderOrder = 3;

      root.add(wallPivot, baseFissureMesh, crackLines);
      this.group.add(root);

      this.items.push({
        root,
        wallPivot,
        bodyMesh,
        innerCoreMesh,
        rimLines,
        damageCrackLines,
        baseFissureMesh,
        crackLines,
        builtKey: '',
        bodyGeo: null,
        coreGeo: null,
        rimGeo: null,
        damageCrackGeo: null,
        fissureGeo: null,
        crackGeo: null,
      });
    }

    for (let i = 0; i < MAX_PRISM_LINKS; i++) {
      const g = new T.Group();
      g.visible = false;
      const hQuad = new T.Mesh(this.linkQuadGeo, this.linkMat);
      hQuad.rotation.x = -Math.PI * 0.5;
      hQuad.renderOrder = 7;
      const vQuad = new T.Mesh(this.linkQuadGeo, this.linkMat);
      vQuad.renderOrder = 7;
      g.add(hQuad, vQuad);
      this.group.add(g);
      this.linkBeams.push({ group: g, hQuad, vQuad });
    }

    this.scene.add(this.group);
  }

  setEnergyColor(color: T.Color, hasTint: number) {
    _color.copy(color);
    this.bodyMat.uniforms.uEnergyColor.value.copy(_color);
    this.bodyMat.uniforms.uHasTint.value = hasTint;
    this.coreMat.uniforms.uEnergyColor.value.copy(_color);
    this.coreMat.uniforms.uHasTint.value = hasTint;
    this.rimMat.uniforms.uEnergyColor.value.copy(_color);
    this.rimMat.uniforms.uHasTint.value = hasTint;
    this.fissureMat.uniforms.uEnergyColor.value.copy(_color);
    this.fissureMat.uniforms.uHasTint.value = hasTint;
    this.linkMat.uniforms.uEnergyColor.value.copy(_color);
    this.linkMat.uniforms.uHasTint.value = hasTint;
  }

  hide() {
    this.group.visible = false;
    for (let i = 0; i < this.items.length; i++) {
      this.items[i].root.visible = false;
    }
    for (let i = 0; i < this.linkBeams.length; i++) {
      this.linkBeams[i].group.visible = false;
    }
  }

  update(system: Barrier3DSystem, time: number) {
    this.bodyMat.uniforms.uTime.value = time;
    this.coreMat.uniforms.uTime.value = time;
    this.rimMat.uniforms.uTime.value = time;
    this.fissureMat.uniforms.uTime.value = time;
    this.linkMat.uniforms.uTime.value = time;

    const walls = system.walls;
    if (walls.length === 0) {
      this.hide();
      return;
    }
    this.group.visible = true;

    let maxCrackFade = 0;
    let maxDmgFlash = 0;
    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      if (i >= walls.length) {
        item.root.visible = false;
        continue;
      }

      const w = walls[i];
      const thick = w.halfThick * 2.0;
      const key = `${w.length.toFixed(2)}_${w.height.toFixed(2)}_${thick.toFixed(2)}`;
      if (item.builtKey !== key) {
        item.bodyGeo?.dispose();
        item.coreGeo?.dispose();
        item.rimGeo?.dispose();
        item.damageCrackGeo?.dispose();
        item.fissureGeo?.dispose();
        item.crackGeo?.dispose();
        const built = buildWallSlotGeometries(w.length, w.height, thick);
        item.bodyGeo = built.bodyGeo;
        item.coreGeo = built.coreGeo;
        item.rimGeo = built.rimGeo;
        item.damageCrackGeo = built.damageCrackGeo;
        item.fissureGeo = built.fissureGeo;
        item.crackGeo = built.crackGeo;
        item.bodyMesh.geometry = built.bodyGeo;
        item.innerCoreMesh.geometry = built.coreGeo;
        item.rimLines.geometry = built.rimGeo;
        item.damageCrackLines.geometry = built.damageCrackGeo;
        item.baseFissureMesh.geometry = built.fissureGeo;
        item.crackLines.geometry = built.crackGeo;
        item.builtKey = key;
      }

      item.root.visible = true;
      item.root.position.set(w.cx, 0, w.cz);
      item.root.rotation.set(0, -w.angle, 0);

      // Emergence rise + end sink + eruption tremor + hit damage shudder & stress cracks
      let yOffset = 0;
      let shakeX = 0;
      let shakeZ = 0;
      let fissureScaleZ = 0.85;
      let preRetractScaleY = 1.0;
      let showFlickerRim = true;
      if (w.phase === 'rising') {
        const easeOut = 1 - Math.pow(1 - w.riseProgress, 2.4);
        yOffset = -w.height * (1 - easeOut);
        const tremorAmp = (1 - w.riseProgress) * 0.16;
        shakeX = Math.sin(time * 68.0 + w.id * 3.1) * tremorAmp;
        shakeZ = Math.cos(time * 74.0 + w.id * 5.7) * tremorAmp;
        fissureScaleZ = 0.55 + 0.72 * easeOut;

        item.crackLines.visible = true;
        const crackScale = 0.48 + 0.52 * easeOut;
        item.crackLines.scale.set(crackScale, 1, crackScale);
        const fade = w.riseProgress < 0.78 ? 1.0 : Math.max(0, (1.0 - w.riseProgress) / 0.22);
        if (fade > maxCrackFade) maxCrackFade = fade;
      } else {
        item.crackLines.visible = false;
        if (w.life < 0.65 && w.life >= 0.26) {
          // Subtle pre-retract flicker telegraphing imminent expiration
          const blink = Math.sin(time * 28.0 + w.id * 2.3);
          showFlickerRim = blink > -0.35;
          preRetractScaleY = 0.96 + 0.04 * (0.5 + 0.5 * blink);
        }
        if (w.life < 0.26) {
          const retract = 1 - Math.max(0, w.life / 0.26);
          yOffset = -w.height * (retract * retract);
          fissureScaleZ = Math.max(0.05, 0.85 * (1 - retract));
        }
      }

      // Hit shudder + progressive crystalline stress fractures as wall HP drops
      const hpRatio = w.maxHp > 0 ? Math.max(0, Math.min(1, w.hp / w.maxHp)) : 1;
      const dmgFrac = 1 - hpRatio;
      const dmgFlash = Math.max(0, Math.min(1, w.damageFlash));
      if (dmgFlash > maxDmgFlash) maxDmgFlash = dmgFlash;
      let hitPunchZ = 1.0;
      if (dmgFlash > 0.01) {
        const hitShake = dmgFlash * 0.15;
        shakeX += Math.sin(time * 96.0 + w.id * 7.3) * hitShake;
        shakeZ += Math.cos(time * 104.0 + w.id * 4.1) * hitShake;
        hitPunchZ = 1.0 + dmgFlash * 0.04;
      }
      if (dmgFrac > 0.15 && item.damageCrackGeo) {
        item.damageCrackLines.visible = true;
        const totalVerts = item.damageCrackGeo.getAttribute('position').count;
        const visibleVerts = Math.min(
          totalVerts,
          Math.max(4, Math.floor((dmgFrac / 0.85) * (totalVerts / 2)) * 2)
        );
        item.damageCrackGeo.setDrawRange(0, visibleVerts);
      } else {
        item.damageCrackLines.visible = false;
      }

      item.rimLines.visible = showFlickerRim;
      item.rimLines.scale.set(1, 1, hitPunchZ);
      item.baseFissureMesh.scale.set(1, 1, fissureScaleZ);
      item.wallPivot.position.set(shakeX, yOffset, shakeZ);
      item.wallPivot.scale.set(1, preRetractScaleY, hitPunchZ);
    }
    this.crackMat.opacity = maxCrackFade * 0.92;
    this.damageCrackMat.opacity = Math.min(0.80, 0.42 + maxDmgFlash * 0.38);

    // Render Volumetric HDR Prismatic Enclosure laser beams bridging adjacent octagonal walls
    const linkCount = Math.min(MAX_PRISM_LINKS, system.links.length);
    for (let i = 0; i < this.linkBeams.length; i++) {
      const lb = this.linkBeams[i];
      if (i >= linkCount) {
        lb.group.visible = false;
        continue;
      }
      const lk = system.links[i];
      const age = lk.maxLife - lk.life;
      if (age < lk.riseDuration * 0.55) {
        lb.group.visible = false;
        continue;
      }
      const dx = lk.x1 - lk.x0;
      const dz = lk.z1 - lk.z0;
      const len = Math.hypot(dx, dz);
      if (len < 0.08) {
        lb.group.visible = false;
        continue;
      }
      const riseFade = Math.min(1, (age - lk.riseDuration * 0.55) / Math.max(0.15, lk.riseDuration * 0.45));
      const endFade = lk.life < 0.26 ? Math.max(0, lk.life / 0.26) : 1;
      const thickScale = Math.max(0.1, riseFade * endFade);
      lb.group.visible = true;
      lb.group.position.set((lk.x0 + lk.x1) * 0.5, 1.42, (lk.z0 + lk.z1) * 0.5);
      lb.group.rotation.set(0, -Math.atan2(dz, dx), 0);
      lb.group.scale.set(len, thickScale, thickScale);
    }
  }

  dispose() {
    for (let i = 0; i < this.items.length; i++) {
      this.items[i].bodyGeo?.dispose();
      this.items[i].coreGeo?.dispose();
      this.items[i].rimGeo?.dispose();
      this.items[i].damageCrackGeo?.dispose();
      this.items[i].fissureGeo?.dispose();
      this.items[i].crackGeo?.dispose();
    }
    this.emptyGeo.dispose();
    this.linkQuadGeo.dispose();
    this.bodyMat.dispose();
    this.coreMat.dispose();
    this.rimMat.dispose();
    this.fissureMat.dispose();
    this.crackMat.dispose();
    this.damageCrackMat.dispose();
    this.linkMat.dispose();
    this.scene.remove(this.group);
  }
}
