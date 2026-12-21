import * as T from 'three';
import type { SolarBeamSystem } from './solarBeam';

export class SolarBeamVisuals {
  private group: T.Group;
  private lensMeshes: Map<
    number,
    {
      group: T.Group;
      ring: T.Mesh;
      coreDisc: T.Mesh;
      flare: T.Mesh;
    }
  > = new Map();
  private freeLensPool: Array<{
    group: T.Group;
    ring: T.Mesh;
    coreDisc: T.Mesh;
    flare: T.Mesh;
  }> = [];

  private beamMeshes: Map<
    number,
    {
      group: T.Group;
      prismBeam: T.Mesh;
      coronaSheath: T.Mesh;
      telegraphLine: T.Mesh;
      shockRings: T.Mesh[];
    }
  > = new Map();
  private freeBeamPool: Array<{
    group: T.Group;
    prismBeam: T.Mesh;
    coronaSheath: T.Mesh;
    telegraphLine: T.Mesh;
    shockRings: T.Mesh[];
  }> = [];

  private scorchPool: T.Mesh[] = [];
  private activeScorchMeshes: T.Mesh[] = [];

  // Geometries
  private lensRingGeo: T.PlaneGeometry;
  private lensCoreGeo: T.CircleGeometry;
  private flareGeo: T.PlaneGeometry;
  private prismCylGeo: T.CylinderGeometry;
  private coronaCylGeo: T.CylinderGeometry;
  private telegraphCylGeo: T.CylinderGeometry;
  private shockRingGeo: T.RingGeometry;
  private scorchGeo: T.PlaneGeometry;

  // Materials & Shaders
  private lensRingMat: T.ShaderMaterial;
  private lensGlassMat: T.MeshBasicMaterial;
  private flareMat: T.ShaderMaterial;
  private prismBeamMat: T.ShaderMaterial;
  private coronaSheathMat: T.ShaderMaterial;
  private telegraphMat: T.ShaderMaterial;
  private shockRingMat: T.ShaderMaterial;
  private scorchMat: T.ShaderMaterial;

  // Blazing & cooling solar particles (2x count, +0-50% size variance, cool dark & vanish)
  private particleGeo: T.PlaneGeometry;
  private particleMat: T.ShaderMaterial;
  private particleMesh: T.InstancedMesh;
  private particleHeatAttr: T.InstancedBufferAttribute;
  private particleHeatData: Float32Array;
  private readonly MAX_PARTICLES = 640;
  private readonly SHOCK_RING_COUNT = 4;

  // Persistent particle pool
  private pActive: Uint8Array;
  private pPosX: Float32Array;
  private pPosY: Float32Array;
  private pPosZ: Float32Array;
  private pVelX: Float32Array;
  private pVelY: Float32Array;
  private pVelZ: Float32Array;
  private pAge: Float32Array;
  private pMaxAge: Float32Array;
  private pSize: Float32Array;
  private pCursor = 0;
  private lastTime: number | null = null;
  private readonly activeIds = new Set<number>();
  private readonly _pMat = new T.Matrix4();
  private readonly _pPos = new T.Vector3();
  private readonly _pQuat = new T.Quaternion();
  private readonly _pScale = new T.Vector3();

  constructor(scene: T.Scene) {
    this.group = new T.Group();
    this.group.name = 'solar_beam_visuals';
    scene.add(this.group);

    // 1. Blazing yellow-orange solar corona ring aperture
    this.lensRingGeo = new T.PlaneGeometry(8.2, 8.2);
    this.lensCoreGeo = new T.CircleGeometry(2.15, 36);

    this.lensRingMat = new T.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      toneMapped: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uTime;

        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          float ang = atan(p.y, p.x);

          float ringDist = abs(r - 0.60);
          float shimmer = 0.88 + 0.14 * sin(ang * 14.0 - uTime * 11.5) * cos(ang * 6.0 + uTime * 5.2);
          float crispRing = exp(-ringDist * ringDist * 220.0) * 0.85 * shimmer;
          float innerGlow = exp(-ringDist * 9.5) * 0.40;
          float outerCorona = exp(-ringDist * 4.2) * 0.22 * smoothstep(1.0, 0.52, r);
          float innerMist = exp(-r * r * 2.8) * 0.12;

          float luma = min(crispRing + innerGlow + outerCorona + innerMist, 0.90);
          float mask = smoothstep(1.0, 0.68, r);

          vec3 amber = vec3(1.0, 0.42, 0.04);
          vec3 gold = vec3(1.0, 0.80, 0.18);
          vec3 whiteHot = vec3(1.0, 0.95, 0.78);

          vec3 col = mix(amber, gold, clamp(innerGlow * 1.4 + outerCorona, 0.0, 1.0));
          col = mix(col, whiteHot, clamp(crispRing * 0.62, 0.0, 0.72));

          float alpha = clamp(luma * mask, 0.0, 0.78);
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col * luma, alpha);
        }
      `,
    });

    this.lensGlassMat = new T.MeshBasicMaterial({
      color: 0xfdba74,
      transparent: true,
      opacity: 0.14,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      depthWrite: false,
    });

    // 2. Blazing Solar Optical Starburst Flare Billboard (strictly yellow-orange-gold)
    this.flareGeo = new T.PlaneGeometry(1, 1);
    this.flareMat = new T.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uScale: { value: 4.8 },
        uIntensity: { value: 1.0 },
      },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      toneMapped: false,
      vertexShader: `
        uniform float uScale;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 mvPosition = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          mvPosition.xy += position.xy * uScale;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uTime;
        uniform float uIntensity;

        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          float ang = atan(p.y, p.x);

          float core = exp(-r * r * 20.0) * 0.72 + exp(-r * 5.2) * 0.34;
          float rays1 = pow(abs(cos(ang * 16.0 + uTime * 0.6)), 10.0) * 0.40;
          float rays2 = pow(abs(sin(ang * 32.0 - uTime * 0.9)), 14.0) * 0.25;
          float rays3 = pow(abs(cos(ang * 8.0)), 6.0) * 0.32;
          float starburst = (rays1 + rays2 + rays3) * exp(-r * 2.4);
          float anamorph = exp(-abs(p.y) * 38.0) * exp(-abs(p.x) * 0.55) * 0.65;
          float halo = smoothstep(0.07, 0.0, abs(r - 0.44)) * 0.24;

          float luma = min((core + starburst + anamorph + halo) * uIntensity, 0.95);
          float mask = smoothstep(1.0, 0.30, r);

          vec3 warmCol = mix(vec3(1.0, 0.42, 0.04), vec3(1.0, 0.90, 0.62), clamp(core * 0.85 + anamorph * 0.5, 0.0, 1.0));
          vec3 streakCol = mix(vec3(1.0, 0.64, 0.12), vec3(1.0, 0.95, 0.80), exp(-abs(p.y) * 65.0));
          vec3 finalCol = mix(warmCol, streakCol, clamp(anamorph * 0.45, 0.0, 1.0));

          gl_FragColor = vec4(finalCol * luma, clamp(luma * mask, 0.0, 0.72));
        }
      `,
    });

    // 3. Subdivided Cylinder Geometries along +Z (0..1) — balanced for smooth glow without vertex bloat
    this.prismCylGeo = new T.CylinderGeometry(0.5, 0.5, 1.0, 12, 32, true);
    this.prismCylGeo.rotateX(Math.PI * 0.5);
    this.prismCylGeo.translate(0, 0, 0.5);

    this.coronaCylGeo = new T.CylinderGeometry(0.5, 0.5, 1.0, 12, 24, true);
    this.coronaCylGeo.rotateX(Math.PI * 0.5);
    this.coronaCylGeo.translate(0, 0, 0.5);

    this.telegraphCylGeo = new T.CylinderGeometry(0.5, 0.5, 1.0, 8, 16, true);
    this.telegraphCylGeo.rotateX(Math.PI * 0.5);
    this.telegraphCylGeo.translate(0, 0, 0.5);

    this.shockRingGeo = new T.RingGeometry(0.62, 1.0, 24);

    // 4a. Primary Prism-Identical Optical Core Beam — Converted to Violent Blazing Yellow-Orange Solar Spectrum
    this.prismBeamMat = new T.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 1.0 },
      },
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: T.FrontSide,
      vertexShader: `
        varying vec3 vColumn;
        varying float vFacet;
        uniform float uTime;
        uniform float uProgress;

        void main() {
          vec3 point = position;
          float zProg = clamp(point.z, 0.0, 1.0);

          // Explosive Prism slam-open + fierce pulse expansion
          float openRamp = smoothstep(1.0, 0.92, uProgress);
          float closeFade = smoothstep(0.0, 0.14, uProgress);
          float slamBurst = 1.0 + 0.22 * exp(-(1.0 - uProgress) * 18.0);
          float radialScale = mix(0.24, 1.0, openRamp) * mix(0.08, 1.0, closeFade) * slamBurst;
          point.xy *= radialScale;

          // Violent high-energy plasma undulation along the 96-unit beam
          float anchor = smoothstep(0.0, 0.035, zProg);
          float wave1 = sin(zProg * 30.0 - uTime * 16.0);
          float wave2 = cos(zProg * 62.0 - uTime * 25.0) * 0.38;
          point.x += (wave1 + wave2) * 0.15 * anchor;
          point.y += sin(zProg * 24.0 - uTime * 13.0 + 1.1) * 0.08 * anchor;

          vec4 mvPosition = modelViewMatrix * vec4(point, 1.0);
          vec3 worldAxis = mat3(modelViewMatrix) * vec3(0.0, 0.0, 1.0);
          vec3 viewN = normalize(mat3(modelViewMatrix) * normal);
          vec2 lateral = vec2(worldAxis.y, -worldAxis.x) / max(length(worldAxis.xy), 0.001);
          float x = dot(viewN.xy, lateral);
          vFacet = clamp(abs(viewN.z), 0.0, 1.0);
          vColumn = vec3(x, uv.y, zProg);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec3 vColumn;
        varying float vFacet;
        uniform float uTime;
        uniform float uProgress;

        vec3 solarSpectrum(float u) {
          vec3 deepOrange = vec3(1.00, 0.26, 0.02);
          vec3 solarOrange = vec3(1.00, 0.56, 0.06);
          vec3 moltenGold = vec3(1.00, 0.84, 0.16);
          vec3 sunYellow = vec3(1.00, 0.96, 0.48);
          float f = fract(u);
          vec3 c = mix(deepOrange, solarOrange, smoothstep(0.0, 0.32, f));
          c = mix(c, moltenGold, smoothstep(0.28, 0.64, f));
          c = mix(c, sunYellow, smoothstep(0.58, 0.86, f));
          c = mix(c, deepOrange, smoothstep(0.84, 1.0, f));
          return c;
        }

        void main() {
          float x = vColumn.x;
          float h = vColumn.y;
          float d = clamp(abs(x), 0.0, 1.0);

          vec3 pureSolarWhite = vec3(1.0, 0.96, 0.84);

          // Prism optical spine & spectral edge structure, balanced for rich solar contrast without whiteout
          float hotSpine = exp(-d * d * 17.5);
          float coreBody = exp(-d * d * 4.2);
          float rimFade = 1.0 - smoothstep(0.70, 0.99, d);
          float surge = 0.86 + 0.14 * sin(h * 88.0 - uTime * 42.0) * cos(h * 34.0 - uTime * 19.0);

          // Fast roaring plasma shock-rings shooting down the beam
          float ring1 = exp(-abs(fract(h * 16.0 - uTime * 7.2) - 0.5) * 15.0);
          float ring2 = exp(-abs(fract(h * 9.0 - uTime * 4.8 + 0.35) - 0.5) * 12.0) * 0.65;
          float rings = ring1 + ring2;

          float specU = d * 0.95 + h * 1.8 - uTime * 1.4 + vFacet * 0.16;
          vec3 solarHue = solarSpectrum(specU);

          float fringeBand = smoothstep(0.06, 0.54, d) * (1.0 - hotSpine * 0.85);
          vec3 col = mix(pureSolarWhite * surge * 0.88, solarHue * surge * 0.88, fringeBand * 0.95);
          col = mix(col, pureSolarWhite * 0.86, clamp(hotSpine * 0.95 + rings * 0.28 * coreBody, 0.0, 0.85));

          float originBloom = smoothstep(0.11, 0.0, h);
          col = mix(col, pureSolarWhite * 0.86, originBloom * 0.40);

          float closeFade = smoothstep(0.0, 0.14, uProgress);
          float endFade = smoothstep(0.0, 0.010, h) * smoothstep(1.0, 0.92, h);
          float alpha = clamp((coreBody * 0.84 + hotSpine * 0.78 + rings * 0.22) * rimFade * closeFade * endFade, 0.0, 0.86);
          if (alpha < 0.02) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    // 4b. Outer Violent Solar Corona Sheath (Additive Roaring Plasma Halo around the Prism Beam)
    this.coronaSheathMat = new T.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 1.0 },
      },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
      side: T.DoubleSide,
      vertexShader: `
        varying vec3 vColumn;
        uniform float uTime;
        uniform float uProgress;

        void main() {
          vec3 point = position;
          float zProg = clamp(point.z, 0.0, 1.0);
          float openRamp = smoothstep(1.0, 0.91, uProgress);
          float closeFade = smoothstep(0.0, 0.16, uProgress);
          float flarePulse = 1.0 + 0.12 * sin(zProg * 36.0 - uTime * 28.0);
          point.xy *= mix(0.3, 1.0, openRamp) * mix(0.1, 1.0, closeFade) * flarePulse;

          float anchor = smoothstep(0.0, 0.04, zProg);
          point.x += sin(zProg * 30.0 - uTime * 16.0) * 0.16 * anchor;

          vec4 mvPosition = modelViewMatrix * vec4(point, 1.0);
          vec3 worldAxis = mat3(modelViewMatrix) * vec3(0.0, 0.0, 1.0);
          vec3 viewN = normalize(mat3(modelViewMatrix) * normal);
          vec2 lateral = vec2(worldAxis.y, -worldAxis.x) / max(length(worldAxis.xy), 0.001);
          float x = dot(viewN.xy, lateral);
          vColumn = vec3(x, uv.y, zProg);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec3 vColumn;
        uniform float uTime;
        uniform float uProgress;

        void main() {
          float d = clamp(abs(vColumn.x), 0.0, 1.0);
          float h = vColumn.y;

          float sheath = exp(-d * d * 2.4) * smoothstep(1.0, 0.35, d);
          float turb1 = 0.5 + 0.5 * sin(h * 52.0 - uTime * 34.0 + vColumn.x * 6.0);
          float turb2 = 0.5 + 0.5 * cos(h * 84.0 - uTime * 48.0 - vColumn.x * 9.0);
          float plasma = sheath * (0.48 + 0.52 * turb1 * turb2);

          vec3 edgeFire = vec3(1.00, 0.32, 0.03);
          vec3 goldFire = vec3(1.00, 0.72, 0.12);
          vec3 col = mix(edgeFire, goldFire, clamp(sheath * 1.15 + turb1 * 0.25, 0.0, 1.0));

          float closeFade = smoothstep(0.0, 0.16, uProgress);
          float endFade = smoothstep(0.0, 0.015, h) * smoothstep(1.0, 0.88, h);
          float alpha = clamp(plasma * 0.30 * closeFade * endFade, 0.0, 0.36);
          if (alpha < 0.015) discard;
          gl_FragColor = vec4(col * 0.78, alpha);
        }
      `,
    });

    // 4c. Blasting Solar Shockwave Rings surging down the corridor
    this.shockRingMat = new T.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
      side: T.DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          float ring = smoothstep(0.55, 0.78, r) * smoothstep(1.0, 0.84, r);
          vec3 col = mix(vec3(1.0, 0.48, 0.06), vec3(1.0, 0.90, 0.42), ring);
          gl_FragColor = vec4(col * 0.82, ring * 0.48);
        }
      `,
    });

    // 4d. Solar Optical Targeting Guide Ray during 2s charge (strictly yellow-orange-gold)
    this.telegraphMat = new T.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: T.DoubleSide,
      vertexShader: `
        varying vec3 vColumn;
        uniform float uTime;

        void main() {
          vec3 point = position;
          float zProg = clamp(point.z, 0.0, 1.0);
          float anchor = smoothstep(0.0, 0.04, zProg);
          point.x += sin(zProg * 28.0 - uTime * 11.0) * 0.11 * anchor;
          vec4 mvPosition = modelViewMatrix * vec4(point, 1.0);
          vec3 worldAxis = mat3(modelViewMatrix) * vec3(0.0, 0.0, 1.0);
          vec3 viewN = normalize(mat3(modelViewMatrix) * normal);
          vec2 lateral = vec2(worldAxis.y, -worldAxis.x) / max(length(worldAxis.xy), 0.001);
          float x = dot(viewN.xy, lateral);
          vColumn = vec3(x, uv.y, zProg);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec3 vColumn;
        uniform float uTime;
        uniform float uProgress;

        vec3 solarSpectrum(float u) {
          vec3 deepOrange = vec3(1.00, 0.28, 0.04);
          vec3 solarOrange = vec3(1.00, 0.58, 0.08);
          vec3 moltenGold = vec3(1.00, 0.86, 0.20);
          float f = fract(u);
          vec3 c = mix(deepOrange, solarOrange, smoothstep(0.0, 0.4, f));
          c = mix(c, moltenGold, smoothstep(0.35, 0.75, f));
          c = mix(c, deepOrange, smoothstep(0.75, 1.0, f));
          return c;
        }

        void main() {
          float d = clamp(abs(vColumn.x), 0.0, 1.0);
          float h = vColumn.y;
          float charge = clamp(uProgress, 0.0, 1.0);
          vec3 pureGoldWhite = vec3(1.0, 0.98, 0.86);

          float spine = 1.0 - smoothstep(0.11, 0.26, d);
          float sheath = (1.0 - smoothstep(0.46, 0.74, d)) * (1.0 - spine);
          float pulsePos = fract(uTime * (1.8 + charge * 2.8));
          float pulse = exp(-abs(fract(h * 4.0) - pulsePos) * 14.0) * smoothstep(0.12, 0.55, charge);

          vec3 spectrum = solarSpectrum(h * 1.5 - uTime * 0.6 + d * 0.3);
          vec3 rayHue = mix(vec3(1.0, 0.56, 0.08), spectrum, 0.65);
          vec3 tint = mix(rayHue, pureGoldWhite, clamp(spine * (0.60 + 0.40 * charge) + pulse * 0.75, 0.0, 1.0));

          float endFade = smoothstep(0.0, 0.015, h) * smoothstep(1.0, 0.92, h);
          float alpha = clamp((spine * (0.76 + 0.24 * charge) + sheath * 0.42 + pulse * 0.68) * endFade * smoothstep(0.0, 0.14, charge), 0.0, 0.95);
          if (alpha < 0.02) discard;
          gl_FragColor = vec4(tint, alpha);
        }
      `,
    });

    // 5. Crisp small ground burn/solar scorch marks (3x denser trail)
    this.scorchGeo = new T.PlaneGeometry(1, 1);
    this.scorchGeo.rotateX(-Math.PI * 0.5);
    this.scorchMat = new T.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uTime;

        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          float mask = smoothstep(1.0, 0.22, r);
          float ember = sin(p.x * 16.0 + uTime * 4.5) * cos(p.y * 16.0 - uTime * 3.5) * 0.18;
          float hotCore = exp(-r * r * 11.0);
          float glow = (exp(-r * r * 5.2) + ember * 0.6) * mask;

          vec3 col = mix(vec3(0.95, 0.22, 0.04), vec3(1.0, 0.72, 0.18), clamp(glow * 1.25, 0.0, 1.0));
          col = mix(col, vec3(1.0, 0.92, 0.72), clamp(hotCore * 0.52, 0.0, 0.65));
          gl_FragColor = vec4(col * (glow * 0.65 + hotCore * 0.25), clamp(glow * 0.56, 0.0, 0.56));
        }
      `,
    });

    // 6. Solar Ray Particles: 2x density (640), 0-50% larger, cooling from incandescent gold to dark cinder before fading
    this.pActive = new Uint8Array(this.MAX_PARTICLES);
    this.pPosX = new Float32Array(this.MAX_PARTICLES);
    this.pPosY = new Float32Array(this.MAX_PARTICLES);
    this.pPosZ = new Float32Array(this.MAX_PARTICLES);
    this.pVelX = new Float32Array(this.MAX_PARTICLES);
    this.pVelY = new Float32Array(this.MAX_PARTICLES);
    this.pVelZ = new Float32Array(this.MAX_PARTICLES);
    this.pAge = new Float32Array(this.MAX_PARTICLES);
    this.pMaxAge = new Float32Array(this.MAX_PARTICLES);
    this.pSize = new Float32Array(this.MAX_PARTICLES);

    this.particleGeo = new T.PlaneGeometry(1, 1);
    this.particleHeatData = new Float32Array(this.MAX_PARTICLES);
    this.particleHeatAttr = new T.InstancedBufferAttribute(this.particleHeatData, 1);
    this.particleHeatAttr.setUsage(T.DynamicDrawUsage);
    this.particleGeo.setAttribute('aHeat', this.particleHeatAttr);

    this.particleMat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.NormalBlending,
      side: T.DoubleSide,
      toneMapped: false,
      vertexShader: `
        attribute float aHeat;
        varying vec2 vUv;
        varying float vHeat;
        void main() {
          vUv = uv;
          vHeat = aHeat;
          vec3 instPos = instanceMatrix[3].xyz;
          float instScale = length(instanceMatrix[0].xyz);
          vec4 mvCenter = modelViewMatrix * vec4(instPos, 1.0);
          mvCenter.xy += position.xy * instScale;
          gl_Position = projectionMatrix * mvCenter;
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        varying float vHeat;

        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;

          float heat = clamp(vHeat, 0.0, 1.0);
          float softDisc = smoothstep(1.0, 0.18, r);
          float hotCore = exp(-r * r * 7.5);

          // Cooling thermal palette: solar white-gold -> blazing orange -> crimson ember -> dark cinder soot
          vec3 darkCinder = vec3(0.05, 0.03, 0.03);
          vec3 emberRed   = vec3(0.76, 0.14, 0.02);
          vec3 solarOrng  = vec3(1.00, 0.54, 0.06);
          vec3 whiteGold  = vec3(1.00, 0.96, 0.68);

          vec3 col = mix(darkCinder, emberRed, smoothstep(0.08, 0.36, heat));
          col = mix(col, solarOrng, smoothstep(0.32, 0.66, heat));
          col = mix(col, whiteGold, smoothstep(0.62, 0.96, heat));
          col += vec3(0.35, 0.25, 0.08) * hotCore * smoothstep(0.35, 0.95, heat);
          col = min(col, vec3(1.05));

          // Darkens visibly around heat 0.08..0.32, then fades alpha cleanly to zero
          float coolFade = smoothstep(0.0, 0.24, heat);
          float alpha = softDisc * coolFade * mix(0.78, 0.98, hotCore * heat);
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    this.particleMesh = new T.InstancedMesh(this.particleGeo, this.particleMat, this.MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.particleMesh.count = 0;
    this.particleMesh.frustumCulled = false;
    this.particleMesh.renderOrder = 16;
    this.group.add(this.particleMesh);

    // Pre-allocate & attach 1 hidden lens, beam, and scorch rig so renderer.compile prewarms ALL shaders at boot
    const preLens = this.createLensRig();
    preLens.group.visible = false;
    this.group.add(preLens.group);
    this.freeLensPool.push(preLens);

    const preBeam = this.createBeamRig();
    preBeam.group.visible = false;
    this.group.add(preBeam.group);
    this.freeBeamPool.push(preBeam);

    for (let s = 0; s < 16; s++) {
      const scorch = new T.Mesh(this.scorchGeo, this.scorchMat);
      scorch.renderOrder = 8;
      scorch.visible = false;
      this.group.add(scorch);
      this.scorchPool.push(scorch);
    }
  }

  private createLensRig() {
    const group = new T.Group();
    group.renderOrder = 14;
    const ring = new T.Mesh(this.lensRingGeo, this.lensRingMat);
    const coreDisc = new T.Mesh(this.lensCoreGeo, this.lensGlassMat);
    const flare = new T.Mesh(this.flareGeo, this.flareMat);
    flare.renderOrder = 15;
    group.add(ring);
    group.add(coreDisc);
    group.add(flare);
    return { group, ring, coreDisc, flare };
  }

  private createBeamRig() {
    const group = new T.Group();
    group.renderOrder = 12;
    const prismBeam = new T.Mesh(this.prismCylGeo, this.prismBeamMat);
    const coronaSheath = new T.Mesh(this.coronaCylGeo, this.coronaSheathMat);
    const telegraphLine = new T.Mesh(this.telegraphCylGeo, this.telegraphMat);
    prismBeam.renderOrder = 13;
    coronaSheath.renderOrder = 14;
    telegraphLine.renderOrder = 11;
    group.add(prismBeam);
    group.add(coronaSheath);
    group.add(telegraphLine);
    const shockRings: T.Mesh[] = [];
    for (let r = 0; r < this.SHOCK_RING_COUNT; r++) {
      const ring = new T.Mesh(this.shockRingGeo, this.shockRingMat);
      ring.renderOrder = 15;
      ring.visible = false;
      group.add(ring);
      shockRings.push(ring);
    }
    return { group, prismBeam, coronaSheath, telegraphLine, shockRings };
  }

  private spawnSolarParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    maxAge: number,
    widthScale = 1
  ) {
    const idx = this.pCursor;
    this.pCursor = (this.pCursor + 1) % this.MAX_PARTICLES;
    this.pActive[idx] = 1;
    this.pPosX[idx] = x;
    this.pPosY[idx] = y;
    this.pPosZ[idx] = z;
    this.pVelX[idx] = vx;
    this.pVelY[idx] = vy;
    this.pVelZ[idx] = vz;
    this.pAge[idx] = 0;
    this.pMaxAge[idx] = maxAge;
    // 0% to +50% larger than the original 0.52 base particle size
    this.pSize[idx] = 0.52 * (1.0 + Math.random() * 0.5) * Math.min(1.5, Math.max(0.95, widthScale));
  }

  update(system: SolarBeamSystem, time: number) {
    this.group.visible = true;

    this.lensRingMat.uniforms.uTime.value = time;
    this.flareMat.uniforms.uTime.value = time;
    this.prismBeamMat.uniforms.uTime.value = time;
    this.coronaSheathMat.uniforms.uTime.value = time;
    this.telegraphMat.uniforms.uTime.value = time;
    this.shockRingMat.uniforms.uTime.value = time;
    this.scorchMat.uniforms.uTime.value = time;

    const dt = this.lastTime === null ? 1 / 60 : Math.min(0.05, Math.max(0.001, time - this.lastTime));
    this.lastTime = time;

    const activeIds = this.activeIds;
    activeIds.clear();
    this.flareMat.uniforms.uIntensity.value = 1.0;

    for (let i = 0; i < system.beams.length; i++) {
      const b = system.beams[i];
      activeIds.add(b.id);

      const targetX = b.ox + Math.cos(b.angle) * b.length;
      const targetZ = b.oz + Math.sin(b.angle) * b.length;

      // --- 1. LENS APERTURE (Pure Solar Corona Ring & Blazing Flare) ---
      let lens = this.lensMeshes.get(b.id);
      if (!lens) {
        lens = this.freeLensPool.pop() ?? (() => {
          const r = this.createLensRig();
          this.group.add(r.group);
          return r;
        })();
        this.lensMeshes.set(b.id, lens);
      }

      lens.group.position.set(b.ox, b.lensY, b.oz);
      lens.group.lookAt(targetX, b.lensY, targetZ);

      const widthScale = Math.max(0.85, b.width / 4.0);
      if (b.phase === 'charging') {
        lens.group.visible = true;
        const chargeProgress = Math.min(1.0, Math.max(0.0, 1.0 - b.chargeTimer / 2.0));
        const pulse = 1.0 + Math.sin(time * 24.0) * 0.1;
        lens.group.scale.set(
          chargeProgress * pulse * widthScale,
          chargeProgress * pulse * widthScale,
          chargeProgress * pulse * widthScale
        );

        lens.flare.visible = chargeProgress > 0.25;
        lens.flare.scale.setScalar((0.55 + chargeProgress * 0.90) * widthScale);

        // 2x swirling converging solar sparks around the charging ring
        const chargeSpawns = Math.max(2, Math.round((8 + chargeProgress * 8) * Math.min(1.5, dt * 60)));
        for (let p = 0; p < chargeSpawns; p++) {
          const pAngle = Math.random() * Math.PI * 2;
          const pRadius = (4.8 + Math.random() * 4.0) * widthScale * (1.0 - chargeProgress * 0.35);
          const px = b.ox + Math.cos(pAngle) * pRadius;
          const py = Math.max(0.25, b.lensY + (Math.random() - 0.5) * 3.0 * widthScale);
          const pz = b.oz + Math.sin(pAngle) * pRadius;
          const swirlSpeed = 4.5 + Math.random() * 3.5;
          const pullSpeed = 4.2 + chargeProgress * 4.8;
          const vx = (-Math.cos(pAngle) * pullSpeed - Math.sin(pAngle) * swirlSpeed);
          const vy = (b.lensY - py) * 2.2 + (Math.random() - 0.5) * 1.2;
          const vz = (-Math.sin(pAngle) * pullSpeed + Math.cos(pAngle) * swirlSpeed);
          this.spawnSolarParticle(px, py, pz, vx, vy, vz, 0.55 + Math.random() * 0.4, widthScale);
        }
      } else if (b.phase === 'firing') {
        lens.group.visible = true;
        const fireProgress = Math.min(1.0, Math.max(0.0, b.fireTimer / 3.0));
        const vibrate = (1.18 + (Math.random() - 0.5) * 0.2) * widthScale;
        lens.group.scale.set(vibrate, vibrate, vibrate);

        lens.flare.visible = true;
        lens.flare.scale.setScalar((1.35 + fireProgress * 0.50 + (Math.random() - 0.5) * 0.24) * widthScale);

        // 2x roaring ember sparks ejected along the solar ray & nozzle that cool down into dark cinders
        const cosA = Math.cos(b.angle);
        const sinA = Math.sin(b.angle);
        const perpX = -sinA;
        const perpZ = cosA;
        const beamSpawns = Math.max(4, Math.round(14 * Math.min(1.6, dt * 60)));
        const maxEmitDist = Math.min(b.length, 54);
        for (let p = 0; p < beamSpawns; p++) {
          const dist = Math.random() * maxEmitDist;
          const side = (Math.random() - 0.5) * b.width * 0.85;
          const px = b.ox + cosA * dist + perpX * side;
          const py = Math.max(0.2, b.lensY + (Math.random() - 0.5) * b.width * 0.42);
          const pz = b.oz + sinA * dist + perpZ * side;
          const outSign = side >= 0 ? 1 : -1;
          const lateralV = outSign * (1.8 + Math.random() * 3.8);
          const forwardV = 3.5 + Math.random() * 6.5;
          const vx = cosA * forwardV + perpX * lateralV;
          const vy = 0.8 + Math.random() * 2.8;
          const vz = sinA * forwardV + perpZ * lateralV;
          this.spawnSolarParticle(px, py, pz, vx, vy, vz, 0.55 + Math.random() * 0.55, widthScale);
        }
      } else {
        lens.group.visible = false;
      }

      // --- 2. VIOLENT SOLAR PRISM BEAM + OUTER CORONA SHEATH + SHOCKWAVES ---
      let beam = this.beamMeshes.get(b.id);
      if (!beam) {
        beam = this.freeBeamPool.pop() ?? (() => {
          const r = this.createBeamRig();
          this.group.add(r.group);
          return r;
        })();
        this.beamMeshes.set(b.id, beam);
      }

      beam.group.position.set(b.ox, b.lensY, b.oz);
      beam.group.lookAt(targetX, b.lensY, targetZ);

      if (b.phase === 'charging') {
        beam.group.visible = true;
        beam.prismBeam.visible = false;
        beam.coronaSheath.visible = false;
        for (let r = 0; r < beam.shockRings.length; r++) beam.shockRings[r].visible = false;

        beam.telegraphLine.visible = true;
        const chargeProgress = Math.min(1.0, Math.max(0.0, 1.0 - b.chargeTimer / 2.0));
        const guideW = 0.28 + chargeProgress * 0.24;
        beam.telegraphLine.scale.set(guideW, guideW, b.length);
        this.telegraphMat.uniforms.uProgress.value = chargeProgress;
      } else if (b.phase === 'firing') {
        beam.group.visible = true;
        beam.telegraphLine.visible = false;

        const fireProgress = Math.min(1.0, Math.max(0.0, b.fireTimer / 3.0));
        const beamW = b.width * 1.04;
        const coronaW = beamW * 1.58;

        beam.prismBeam.visible = true;
        beam.prismBeam.scale.set(beamW, beamW, b.length);
        this.prismBeamMat.uniforms.uProgress.value = fireProgress;

        beam.coronaSheath.visible = true;
        beam.coronaSheath.scale.set(coronaW, coronaW, b.length);
        this.coronaSheathMat.uniforms.uProgress.value = fireProgress;

        // Sequential high-velocity solar shockwave rings firing down the laser corridor
        const fireAge = 3.0 - b.fireTimer;
        for (let r = 0; r < beam.shockRings.length; r++) {
          const ring = beam.shockRings[r];
          const phase = (fireAge * 2.4 + r / beam.shockRings.length) % 1.0;
          ring.visible = fireProgress > 0.08;
          ring.position.set(0, 0, 1.2 + phase * 42.0);
          const ringScale = beamW * (0.72 + phase * 0.85) * Math.min(1.0, fireProgress * 4.0);
          ring.scale.set(ringScale, ringScale, 1.0);
        }
      } else {
        beam.group.visible = false;
      }
    }

    // Recycle removed beams into persistent pools (zero scene churn)
    for (const [id, lens] of this.lensMeshes.entries()) {
      if (!activeIds.has(id)) {
        lens.group.visible = false;
        this.freeLensPool.push(lens);
        this.lensMeshes.delete(id);
      }
    }
    for (const [id, beam] of this.beamMeshes.entries()) {
      if (!activeIds.has(id)) {
        beam.group.visible = false;
        this.freeBeamPool.push(beam);
        this.beamMeshes.delete(id);
      }
    }

    // Advance & render cooling solar particles (continues seamlessly until cooled dark & faded)
    let visibleCount = 0;
    this._pQuat.identity();
    for (let p = 0; p < this.MAX_PARTICLES; p++) {
      if (!this.pActive[p]) continue;
      this.pAge[p] += dt;
      if (this.pAge[p] >= this.pMaxAge[p]) {
        this.pActive[p] = 0;
        continue;
      }
      // Slight thermal drag & cooling slowdown
      const drag = Math.exp(-dt * 1.45);
      this.pVelX[p] *= drag;
      this.pVelY[p] = this.pVelY[p] * drag - 0.5 * dt;
      this.pVelZ[p] *= drag;
      this.pPosX[p] += this.pVelX[p] * dt;
      this.pPosY[p] = Math.max(0.12, this.pPosY[p] + this.pVelY[p] * dt);
      this.pPosZ[p] += this.pVelZ[p] * dt;

      const heat = Math.max(0.0, 1.0 - this.pAge[p] / this.pMaxAge[p]);
      const coolSize = this.pSize[p] * (0.45 + 0.55 * Math.min(1.0, heat * 1.8));
      this._pPos.set(this.pPosX[p], this.pPosY[p], this.pPosZ[p]);
      this._pScale.set(coolSize, coolSize, coolSize);
      this._pMat.compose(this._pPos, this._pQuat, this._pScale);
      this.particleMesh.setMatrixAt(visibleCount, this._pMat);
      this.particleHeatData[visibleCount] = heat;
      visibleCount++;
    }
    this.particleMesh.count = visibleCount;
    this.particleMesh.visible = visibleCount > 0;
    if (visibleCount > 0) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      this.particleHeatAttr.needsUpdate = true;
    }

    // --- 3. GROUND BURN SCORCH DECALS (pooled with visibility toggle, zero scene churn) ---
    while (this.activeScorchMeshes.length < system.scorches.length) {
      let mesh = this.scorchPool.pop();
      if (!mesh) {
        mesh = new T.Mesh(this.scorchGeo, this.scorchMat);
        mesh.renderOrder = 8;
        this.group.add(mesh);
      }
      mesh.visible = true;
      this.activeScorchMeshes.push(mesh);
    }
    while (this.activeScorchMeshes.length > system.scorches.length) {
      const mesh = this.activeScorchMeshes.pop()!;
      mesh.visible = false;
      this.scorchPool.push(mesh);
    }

    for (let s = 0; s < system.scorches.length; s++) {
      const scorch = system.scorches[s];
      const mesh = this.activeScorchMeshes[s];
      mesh.position.set(scorch.x, 0.05, scorch.z);
      const lifeRatio = Math.max(0.0, scorch.life / scorch.maxLife);
      const sz = scorch.radius * (1.05 + (1.0 - lifeRatio) * 0.28);
      mesh.scale.set(sz, 1.0, sz);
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
    this.lensRingGeo.dispose();
    this.lensCoreGeo.dispose();
    this.lensRingMat.dispose();
    this.lensGlassMat.dispose();
    this.flareGeo.dispose();
    this.flareMat.dispose();
    this.prismCylGeo.dispose();
    this.coronaCylGeo.dispose();
    this.telegraphCylGeo.dispose();
    this.shockRingGeo.dispose();
    this.prismBeamMat.dispose();
    this.coronaSheathMat.dispose();
    this.telegraphMat.dispose();
    this.shockRingMat.dispose();
    this.scorchGeo.dispose();
    this.scorchMat.dispose();
    this.particleGeo.dispose();
    this.particleMat.dispose();
    this.particleMesh.dispose();
  }
}
