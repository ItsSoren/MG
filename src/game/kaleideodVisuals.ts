import * as T from 'three';
import type { KaleideodSystem } from './kaleideod';

// Pre-allocated math helpers (zero GC in render loop)
const _up = new T.Vector3(0, 1, 0);
const _start = new T.Vector3();
const _end = new T.Vector3();
const _dir = new T.Vector3();
const _mid = new T.Vector3();
const _quat = new T.Quaternion();
const _scale = new T.Vector3();
const _mat4 = new T.Matrix4();
const _color = new T.Color();

const MAX_MINI_PRISM_BEAMS = 64;

interface ShardVisualItem {
  root: T.Group;
  plate: T.Mesh;
  rim: T.LineSegments;
  crack: T.LineSegments;
  plateGeo: T.BufferGeometry;
  rimGeo: T.BufferGeometry;
  crackGeo: T.BufferGeometry;
  spinSpeedX: number;
  spinSpeedY: number;
  spinSpeedZ: number;
  baseRoll: number;
  basePitch: number;
  hueOffset: number;
}

/** Deterministic PRNG for unique shattered glass fragment geometry */
function mulberry32(seed: number): () => number {
  let a = Math.floor(seed * 100000) >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a unique, sharp, thin shattered-glass fragment in 3D
 * (acute jagged broken-glass splinters + crisp internal fracture hairlines).
 */
function createBrokenGlassShard(seed: number): {
  plateGeo: T.BufferGeometry;
  rimGeo: T.BufferGeometry;
  crackGeo: T.BufferGeometry;
} {
  const rand = mulberry32(seed);
  const archetype = Math.floor(rand() * 5);
  const pts: Array<[number, number]> = [];

  if (archetype === 0) {
    // Clean asymmetric broken-pane triangle with slightly clipped base
    const topY = 0.72 + rand() * 0.26;
    const botY = -0.46 - rand() * 0.20;
    const rightX = 0.34 + rand() * 0.20;
    const leftX = -0.32 - rand() * 0.20;
    const tipX = (rand() - 0.5) * 0.26;
    pts.push(
      [tipX, topY],
      [rightX, botY + 0.16 + rand() * 0.18],
      [rightX * 0.28, botY],
      [leftX, botY + 0.08 + rand() * 0.14]
    );
  } else if (archetype === 1) {
    // Skewed broken window-glass trapezoid (4 clean straight edges)
    const hTop = 0.52 + rand() * 0.24;
    const hBot = -0.48 - rand() * 0.22;
    const topW = 0.24 + rand() * 0.18;
    const botW = 0.42 + rand() * 0.22;
    const shear = (rand() - 0.5) * 0.22;
    pts.push(
      [-topW + shear, hTop],
      [topW + shear, hTop - 0.08 - rand() * 0.16],
      [botW, hBot + rand() * 0.14],
      [-botW * 0.85, hBot]
    );
  } else if (archetype === 2) {
    // Broad irregular convex pentagon pane chunk
    const topY = 0.64 + rand() * 0.24;
    const botY = -0.50 - rand() * 0.20;
    const wR = 0.40 + rand() * 0.22;
    const wL = -0.38 - rand() * 0.22;
    pts.push(
      [(rand() - 0.5) * 0.22, topY],
      [wR, 0.14 + (rand() - 0.5) * 0.16],
      [wR * 0.68, botY + 0.06 + rand() * 0.12],
      [wL * 0.55, botY],
      [wL, 0.10 + (rand() - 0.5) * 0.18]
    );
  } else if (archetype === 3) {
    // Faceted elongated glass rhombus / diamond pane
    const len = 0.72 + rand() * 0.26;
    const halfW = 0.26 + rand() * 0.16;
    const tilt = (rand() > 0.5 ? 1 : -1) * (0.12 + rand() * 0.16);
    pts.push(
      [tilt, len],
      [halfW + tilt * 0.22, 0.08 + (rand() - 0.5) * 0.16],
      [-tilt * 0.75, -len * 0.76],
      [-halfW - tilt * 0.20, -0.10 + (rand() - 0.5) * 0.16]
    );
  } else {
    // Thick chipped rectangular glass plate (5 clean convex edges)
    const halfH = 0.52 + rand() * 0.20;
    const halfW = 0.34 + rand() * 0.20;
    const chip = 0.16 + rand() * 0.14;
    pts.push(
      [-halfW, halfH],
      [halfW - chip, halfH],
      [halfW, halfH - chip - 0.06],
      [halfW * 0.90, -halfH],
      [-halfW * 0.88, -halfH + 0.08 + rand() * 0.12]
    );
  }

  // Re-center 2D polygon around its centroid so unstable rotation stays centered
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < pts.length; i++) {
    cx += pts[i][0];
    cy += pts[i][1];
  }
  cx /= pts.length;
  cy /= pts.length;

  const shape = new T.Shape();
  const sizeRestore = 1.28;
  for (let i = 0; i < pts.length; i++) {
    const px = (pts[i][0] - cx) * sizeRestore;
    const py = (pts[i][1] - cy) * sizeRestore;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  shape.closePath();

  // Solid, thicker beveled broken-glass slab
  const thickness = 0.095 + rand() * 0.065;
  const plateGeo = new T.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.026,
    bevelSize: 0.022,
    bevelSegments: 1,
  });
  plateGeo.translate(0, 0, -thickness * 0.5);
  plateGeo.computeVertexNormals();

  const rimGeo = new T.EdgesGeometry(plateGeo, 20);

  // Add crisp internal stress fracture hairlines across the broken glass face
  const zFace = thickness * 0.5 + 0.028;
  const crackCoords: number[] = [];
  const pA = pts[0];
  const pB = pts[Math.floor(pts.length * 0.5)];
  const midX = ((pA[0] + pB[0]) * 0.5 - cx + (rand() - 0.5) * 0.10) * sizeRestore;
  const midY = ((pA[1] + pB[1]) * 0.5 - cy + (rand() - 0.5) * 0.10) * sizeRestore;
  crackCoords.push(
    (pA[0] - cx) * 0.84 * sizeRestore, (pA[1] - cy) * 0.84 * sizeRestore, zFace,
    midX, midY, zFace,
    midX, midY, zFace,
    (pB[0] - cx) * 0.80 * sizeRestore, (pB[1] - cy) * 0.80 * sizeRestore, zFace,
    // Mirror on back face
    (pA[0] - cx) * 0.84 * sizeRestore, (pA[1] - cy) * 0.84 * sizeRestore, -zFace,
    midX, midY, -zFace,
    midX, midY, -zFace,
    (pB[0] - cx) * 0.80 * sizeRestore, (pB[1] - cy) * 0.80 * sizeRestore, -zFace
  );
  if (pts.length >= 4) {
    const pC = pts[Math.floor(pts.length * 0.25) + 1];
    crackCoords.push(
      midX, midY, zFace,
      (pC[0] - cx) * 0.74 * sizeRestore, (pC[1] - cy) * 0.74 * sizeRestore, zFace
    );
  }
  const crackGeo = new T.BufferGeometry();
  crackGeo.setAttribute('position', new T.Float32BufferAttribute(crackCoords, 3));

  return { plateGeo, rimGeo, crackGeo };
}

/**
 * Dichroic fractured glass shader: crisp crystal reflections, prismatic Fresnel rim,
 * and specular sheen across every unique beveled glass fragment.
 */
function createShatteredGlassMaterial(): T.ShaderMaterial {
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
    side: T.DoubleSide,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vNormalView = normalize(normalMatrix * normal);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;

      vec3 glassSpectrum(float u) {
        vec3 cyan = vec3(0.14, 0.86, 1.00);
        vec3 violet = vec3(0.56, 0.28, 1.00);
        vec3 rose = vec3(1.00, 0.26, 0.68);
        vec3 azure = vec3(0.32, 0.62, 1.00);
        float f = fract(u);
        vec3 c = mix(cyan, violet, smoothstep(0.0, 0.34, f));
        c = mix(c, rose, smoothstep(0.32, 0.66, f));
        c = mix(c, azure, smoothstep(0.64, 0.88, f));
        c = mix(c, cyan, smoothstep(0.84, 1.0, f));
        return c;
      }

      void main() {
        vec3 n = normalize(vNormalView);
        if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(vViewPos);
        float ndv = abs(dot(n, v));
        float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 1.9);

        // Moving sharp specular glint across fractured glass facet
        vec3 lightDir = normalize(vec3(0.45, 0.78, 0.55));
        vec3 halfVec = normalize(lightDir + v);
        float spec = pow(max(0.0, abs(dot(n, halfVec))), 28.0);

        float specPhase = vLocalPos.x * 0.55 + vLocalPos.y * 0.65 + ndv * 0.90 - uTime * 0.45;
        vec3 rainbow = glassSpectrum(specPhase);
        vec3 tintCol = mix(rainbow, mix(uEnergyColor, vec3(0.95), 0.16), uHasTint * 0.82);

        // Translucent chromatic crystal interior + vivid dichroic edges + sharp specular glint
        vec3 baseGlass = mix(vec3(0.62, 0.78, 0.94), tintCol, 0.66);
        vec3 col = mix(baseGlass, tintCol * 1.0, fresnel * 0.78);
        col = mix(col, vec3(0.95, 0.97, 1.0), clamp(spec * 0.52 + fresnel * 0.16, 0.0, 0.62));

        float alpha = clamp(0.46 + fresnel * 0.36 + spec * 0.24, 0.0, 0.82);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
}

/**
 * Richly Saturated Prism Laser Column Shader:
 * 2x wider prismatic column with deep chromatic dispersion (cyan/violet/magenta/amber
 * or player energy tint) and a restrained luminous inner filament instead of washed-out white.
 */
function createMiniPrismBeamMaterial(): T.ShaderMaterial {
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
    side: T.FrontSide,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 vColumn;
      varying float vFacet;
      void main() {
        vec3 point = position;
        #ifdef USE_INSTANCING_COLOR
          // instanceColor.r = age (0 at fire -> 1 at fadeout)
          float instAge = instanceColor.r;
        #else
          float instAge = 0.0;
        #endif

        float t = clamp(instAge, 0.0, 1.0);
        float slam = smoothstep(0.0, 0.12, t);
        float close = smoothstep(0.72, 1.0, t);
        float radialScale = mix(0.28, 1.0, slam) * (1.0 - 0.88 * close);
        point.xz *= radialScale;

        #ifdef USE_INSTANCING
          vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(point, 1.0);
          vec3 worldAxis = mat3(modelViewMatrix) * mat3(instanceMatrix) * vec3(0.0, 1.0, 0.0);
          vec3 viewN = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal);
        #else
          vec4 mvPosition = modelViewMatrix * vec4(point, 1.0);
          vec3 worldAxis = mat3(modelViewMatrix) * vec3(0.0, 1.0, 0.0);
          vec3 viewN = normalize(mat3(modelViewMatrix) * normal);
        #endif

        vec2 lateral = vec2(worldAxis.y, -worldAxis.x) / max(length(worldAxis.xy), 0.001);
        float x = dot(viewN.xy, lateral);
        vFacet = clamp(abs(viewN.z), 0.0, 1.0);
        // uv.y = 0 at target/bottom, 1 at shard/top
        vColumn = vec3(x, uv.y, t);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec3 vColumn;
      varying float vFacet;
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;

      vec3 prismSpectrum(float u) {
        vec3 cyan = vec3(0.04, 0.82, 1.00);
        vec3 violet = vec3(0.48, 0.18, 1.00);
        vec3 magenta = vec3(0.98, 0.14, 0.58);
        vec3 amber = vec3(1.00, 0.66, 0.14);
        float f = fract(u);
        vec3 c = mix(cyan, violet, smoothstep(0.0, 0.34, f));
        c = mix(c, magenta, smoothstep(0.30, 0.66, f));
        c = mix(c, amber, smoothstep(0.62, 0.88, f));
        c = mix(c, cyan, smoothstep(0.84, 1.0, f));
        return c;
      }

      void main() {
        float x = vColumn.x;
        float h = vColumn.y;
        float t = vColumn.z;
        float d = clamp(abs(x), 0.0, 1.0);
        float drop = 1.0 - h;

        // Restrained bright inner thread + rich saturated optical body (much less white)
        float hotSpine = exp(-d * d * 52.0);
        float coreBody = exp(-d * d * 4.2);
        float rimFade = 1.0 - smoothstep(0.72, 0.99, d);
        float wave = 0.88 + 0.12 * sin(drop * 26.0 - uTime * 34.0);

        // Fast descending spectral rings from shard to target
        float ring = exp(-abs(fract(drop * 3.5 - t * 4.8) - 0.5) * 15.0);

        float specU = d * 0.92 + drop * 0.38 - uTime * 1.1 + vFacet * 0.16;
        vec3 rainbow = prismSpectrum(specU);
        vec3 secondBand = prismSpectrum(specU + 0.24);
        vec3 tintedBody = mix(rainbow, uEnergyColor * 0.96, uHasTint * 0.85);
        vec3 tintedCore = mix(secondBand, mix(uEnergyColor * 1.04, vec3(0.94, 0.97, 1.0), 0.22), uHasTint * 0.85);

        // Saturated chromatic core transitioning into deep spectral fringes
        float fringeBand = smoothstep(0.14, 0.68, d);
        vec3 col = mix(tintedCore * 0.92, tintedBody * 0.88, fringeBand) * wave;

        // Subtle luminous filament along the very center (tinted, not blinding pure white)
        vec3 spineTint = mix(tintedCore * 1.0, vec3(0.94, 0.96, 1.0), 0.28);
        col = mix(col, spineTint, clamp(hotSpine * 0.52 + ring * 0.28 * coreBody, 0.0, 0.68));

        // Chromatic impact & origin brightening without blowing out to white
        float endBloom = smoothstep(0.14, 0.0, h) + smoothstep(0.88, 1.0, h) * 0.45;
        col = mix(col, spineTint * 0.95, clamp(endBloom * 0.26, 0.0, 0.36));

        float closeFade = 1.0 - smoothstep(0.76, 1.0, t);
        float endFade = smoothstep(0.0, 0.03, h) * smoothstep(1.0, 0.94, h);
        float alpha = clamp((coreBody * 0.76 + hotSpine * 0.44 + ring * 0.22) * rimFade * closeFade * endFade, 0.0, 0.76);
        if (alpha < 0.02) discard;

        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
}

export class KaleideodVisuals {
  private group: T.Group;
  private shardMeshes: Map<number, ShardVisualItem> = new Map();
  private domeLines: T.LineSegments | null = null;
  private domeLineAttr: T.Float32BufferAttribute | null = null;
  private readonly activeIds = new Set<number>();
  private readonly shardPosScratch: T.Vector3[] = [];

  // Shared materials & instanced prism beam pool
  private glassMat: T.ShaderMaterial;
  private rimMat: T.LineBasicMaterial;
  private crackMat: T.LineBasicMaterial;
  private domeMat: T.LineBasicMaterial;

  private beamGeo: T.CylinderGeometry;
  private beamMat: T.ShaderMaterial;
  private beamPool: T.InstancedMesh;

  constructor(scene: T.Scene) {
    this.group = new T.Group();
    this.group.name = 'kaleideod_visuals';
    scene.add(this.group);

    // 1. Dichroic broken glass materials
    this.glassMat = createShatteredGlassMaterial();
    this.rimMat = new T.LineBasicMaterial({
      color: 0x0e0e10,
      transparent: true,
      opacity: 0.92,
    });
    this.crackMat = new T.LineBasicMaterial({
      color: 0xa5f3fc,
      transparent: true,
      opacity: 0.38,
      blending: T.AdditiveBlending,
      depthWrite: false,
    });

    // 2. Prism Laser Column InstancedMesh (axis along local +Y, unit height)
    this.beamGeo = new T.CylinderGeometry(1.0, 1.0, 1.0, 8, 1, true);
    this.beamMat = createMiniPrismBeamMaterial();
    this.beamPool = new T.InstancedMesh(this.beamGeo, this.beamMat, MAX_MINI_PRISM_BEAMS);
    this.beamPool.frustumCulled = false;
    this.beamPool.count = 0;
    this.beamPool.renderOrder = 11;
    this.beamPool.setColorAt(0, new T.Color(0, 0, 0));
    this.group.add(this.beamPool);

    // 3. Cathedral ultimate dome laser links
    this.domeMat = new T.LineBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.40,
      blending: T.AdditiveBlending,
      depthWrite: false,
    });
  }

  setEnergyColor(color: T.Color, hasTint: number): void {
    this.glassMat.uniforms.uEnergyColor.value.copy(color);
    this.glassMat.uniforms.uHasTint.value = hasTint;
    this.beamMat.uniforms.uEnergyColor.value.copy(color);
    this.beamMat.uniforms.uHasTint.value = hasTint;
  }

  update(system: KaleideodSystem, time: number, isCathedral = false) {
    this.group.visible = true;
    this.glassMat.uniforms.uTime.value = time;
    this.beamMat.uniforms.uTime.value = time;

    this.activeIds.clear();
    let shardPosCount = 0;
    let beamIdx = 0;

    // --- 1. RENDER 13-15 SMALL UNSTABLE SHATTERED GLASS FRAGMENTS ---
    for (let i = 0; i < system.shards.length; i++) {
      const s = system.shards[i];
      this.activeIds.add(s.id);

      let item = this.shardMeshes.get(s.id);
      if (!item) {
        const { plateGeo, rimGeo, crackGeo } = createBrokenGlassShard(s.seed);
        const root = new T.Group();
        root.renderOrder = 12;

        const plate = new T.Mesh(plateGeo, this.glassMat);
        const rim = new T.LineSegments(rimGeo, this.rimMat);
        const crack = new T.LineSegments(crackGeo, this.crackMat);

        root.add(plate);
        root.add(rim);
        root.add(crack);
        this.group.add(root);

        const r = mulberry32(s.seed + 91.7);
        item = {
          root,
          plate,
          rim,
          crack,
          plateGeo,
          rimGeo,
          crackGeo,
          spinSpeedX: (r() - 0.5) * 1.9,
          spinSpeedY: (r() > 0.5 ? 1 : -1) * (1.1 + r() * 1.5),
          spinSpeedZ: (r() - 0.5) * 1.5,
          baseRoll: s.roll,
          basePitch: s.pitch,
          hueOffset: r(),
        };
        this.shardMeshes.set(s.id, item);
      }

      // Unstable dimensional tremor: always slightly twitchy, spikes right before & after teleport blinks
      const preBlink = s.phaseTimer < 0.18 ? (0.18 - s.phaseTimer) / 0.18 : 0;
      const postBlink = s.blinkFlash ?? 0;
      const instability = 0.055 + preBlink * 0.24 + postBlink * 0.30;
      const stepT = Math.floor(time * 28.0 + s.id * 3.7);
      const jitterX = Math.sin(stepT * 12.9898 + s.id * 1.7) * instability;
      const jitterY = Math.cos(stepT * 78.233 + s.id * 2.3) * instability * 0.85;
      const jitterZ = Math.sin(stepT * 37.719 + s.id * 3.1) * instability;

      const descentDelta = Math.max(0, s.y - s.targetY);
      const hoverY = s.y + Math.sin(time * 3.8 + s.id * 1.3) * 0.18 + jitterY;
      const renderX = s.x + jitterX;
      const renderZ = s.z + jitterZ;
      item.root.position.set(renderX, hoverY, renderZ);

      const tumbleBoost = 1.0 + Math.min(2.6, descentDelta * 0.18);
      const rotTwitch = (preBlink * 0.32 + postBlink * 0.45) * Math.sin(time * 68.0 + s.id * 5.3);
      item.root.rotation.set(
        s.pitch + Math.sin(time * 2.4 + s.id) * 0.46 + descentDelta * 0.20 * item.spinSpeedX + rotTwitch,
        time * item.spinSpeedY * tumbleBoost + s.id * 1.1 + postBlink * 1.4,
        s.roll + Math.cos(time * 2.1 + s.id) * 0.40 + descentDelta * 0.14 * item.spinSpeedZ - rotTwitch * 0.8
      );

      // Anisotropic phase-blink glitch stretch + teleport-vanish warp-out + fire recoil + fallback end fade
      const vanishT = s.vanishing
        ? Math.max(0, Math.min(1, 1 - (s.vanishTimer ?? 0) / 0.14))
        : 0;
      const endFade = s.vanishing
        ? Math.max(0.01, 1 - vanishT * 0.92)
        : s.life < 0.35
          ? Math.max(0.05, s.life / 0.35)
          : 1.0;
      const fireKick = s.currentLaser && s.currentLaser.alpha > 0.72 ? 1.16 : 1.0;
      const baseSc = s.scale * endFade * fireKick;
      if (s.vanishing) {
        const stretchY = 1.0 + vanishT * 1.65;
        const squashXZ = Math.max(0.02, 1.0 - vanishT * 0.95);
        item.root.scale.set(s.scale * squashXZ, s.scale * endFade * stretchY, s.scale * squashXZ);
      } else if (postBlink > 0.05 || preBlink > 0.05) {
        const stretchY = 1.0 + postBlink * 0.55 - preBlink * 0.22 * Math.sin(time * 95.0 + s.id);
        const squashXZ = Math.max(0.42, 1.0 - postBlink * 0.28 + preBlink * 0.24 * Math.cos(time * 88.0 + s.id));
        item.root.scale.set(baseSc * squashXZ, baseSc * stretchY, baseSc * squashXZ);
      } else {
        item.root.scale.setScalar(baseSc);
      }

      if (isCathedral) {
        if (shardPosCount >= this.shardPosScratch.length) {
          this.shardPosScratch.push(new T.Vector3(renderX, hoverY, renderZ));
        } else {
          this.shardPosScratch[shardPosCount].set(renderX, hoverY, renderZ);
        }
        shardPosCount++;
      }

      // --- 2. 2x THICKER CHROMATIC PRISM LASER COLUMNS (Shard -> Target) ---
      if (s.currentLaser && s.currentLaser.alpha > 0 && beamIdx < MAX_MINI_PRISM_BEAMS) {
        _start.set(renderX, hoverY, renderZ);
        _end.set(s.currentLaser.tx, s.currentLaser.ty, s.currentLaser.tz);
        _dir.subVectors(_start, _end); // bottom (uv.y=0) at enemy, top (uv.y=1) at shard
        const len = _dir.length();
        if (len > 0.05) {
          _dir.multiplyScalar(1 / len);
          _mid.addVectors(_start, _end).multiplyScalar(0.5);
          _quat.setFromUnitVectors(_up, _dir);

          // 33% thinner chromatic Prism laser column (0.42 * 0.67 = 0.28u radius), scaled by Amplitude
          const beamRadius = 0.28 * (s.areaMult ? 1 + (Math.max(0.85, s.areaMult) - 1) * 0.65 : 1);
          _scale.set(beamRadius, len, beamRadius);
          _mat4.compose(_mid, _quat, _scale);
          this.beamPool.setMatrixAt(beamIdx, _mat4);

          const age = Math.max(0, Math.min(1, 1.0 - s.currentLaser.alpha));
          _color.setRGB(age, 1.0, 0.0);
          this.beamPool.setColorAt(beamIdx, _color);

          beamIdx++;
        }
      }
    }

    // Sync instanced prism beam pool
    this.beamPool.count = beamIdx;
    this.beamPool.visible = beamIdx > 0;
    if (beamIdx > 0) {
      this.beamPool.instanceMatrix.needsUpdate = true;
      if (this.beamPool.instanceColor) this.beamPool.instanceColor.needsUpdate = true;
    }

    // Clean up & properly dispose unique geometries of expired shards
    for (const [id, item] of this.shardMeshes.entries()) {
      if (!this.activeIds.has(id)) {
        this.group.remove(item.root);
        item.plateGeo.dispose();
        item.rimGeo.dispose();
        item.crackGeo.dispose();
        this.shardMeshes.delete(id);
      }
    }

    // --- 4. ULTIMATE CATHEDRAL LASER DOME ---
    if (isCathedral && shardPosCount >= 3) {
      const vertCount = shardPosCount * 4;
      const neededFloats = vertCount * 3;
      if (!this.domeLines) {
        const initialFloats = Math.max(32 * 12, neededFloats);
        const domeGeo = new T.BufferGeometry();
        this.domeLineAttr = new T.Float32BufferAttribute(new Float32Array(initialFloats), 3);
        this.domeLineAttr.setUsage(T.DynamicDrawUsage);
        domeGeo.setAttribute('position', this.domeLineAttr);
        this.domeLines = new T.LineSegments(domeGeo, this.domeMat);
        this.domeLines.renderOrder = 10;
        this.group.add(this.domeLines);
      } else if (!this.domeLineAttr || neededFloats > this.domeLineAttr.array.length) {
        const nextFloats = Math.max(neededFloats, (this.domeLineAttr?.array.length ?? 0) * 2);
        this.domeLineAttr = new T.Float32BufferAttribute(new Float32Array(nextFloats), 3);
        this.domeLineAttr.setUsage(T.DynamicDrawUsage);
        this.domeLines.geometry.setAttribute('position', this.domeLineAttr);
      }
      const arr = this.domeLineAttr.array as Float32Array;
      let o = 0;
      for (let i = 0; i < shardPosCount; i++) {
        const p1 = this.shardPosScratch[i];
        const p2 = this.shardPosScratch[(i + 1) % shardPosCount];
        arr[o++] = p1.x;
        arr[o++] = p1.y;
        arr[o++] = p1.z;
        arr[o++] = p2.x;
        arr[o++] = p2.y;
        arr[o++] = p2.z;
        arr[o++] = p1.x;
        arr[o++] = p1.y;
        arr[o++] = p1.z;
        arr[o++] = p1.x;
        arr[o++] = 0.05;
        arr[o++] = p1.z;
      }
      this.domeLineAttr.needsUpdate = true;
      this.domeLines.geometry.setDrawRange(0, vertCount);
      this.domeLines.visible = true;
    } else if (this.domeLines) {
      this.domeLines.visible = false;
    }
  }

  hide() {
    this.group.visible = false;
  }

  show() {
    this.group.visible = true;
  }

  dispose() {
    if (this.group.parent) {
      this.group.parent.remove(this.group);
    }
    for (const item of this.shardMeshes.values()) {
      item.plateGeo.dispose();
      item.rimGeo.dispose();
      item.crackGeo.dispose();
    }
    this.shardMeshes.clear();
    this.activeIds.clear();
    this.shardPosScratch.length = 0;
    if (this.domeLines) {
      this.domeLines.geometry.dispose();
      this.domeLines = null;
    }
    this.domeLineAttr = null;
    this.glassMat.dispose();
    this.rimMat.dispose();
    this.crackMat.dispose();
    this.domeMat.dispose();
    this.beamGeo.dispose();
    this.beamMat.dispose();
  }
}
