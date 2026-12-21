import * as THREE from 'three';

// Architectural Optical Prism Beam & Targeting Ray matching Magic Geometry's
// Prismatic Beam DA (blazing pure-white core spine + vivid optical dispersion fringes).
export function createPrismColumn(guide: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uEnergyColor: { value: new THREE.Color(0xffffff) },
        uHasTint: { value: 0 },
      },
    ]),
    fog: true,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: guide ? THREE.DoubleSide : THREE.FrontSide,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 vColumn;
      varying float vFacet;
      varying float vTipH;
      varying float vGroundHit;
      void main() {
        vec3 point = position;
        #ifdef USE_INSTANCING_COLOR
          float instAge = instanceColor.r;
          float instTipH = instanceColor.g > 0.01 ? instanceColor.g : 0.85;
          float instHit = instanceColor.b;
        #else
          float instAge = 0.0;
          float instTipH = 0.85;
          float instHit = 1.0;
        #endif
        ${
          guide
            ? ''
            : `
        float t = instAge;
        float slam = smoothstep(0.0, 0.055, t);
        float close = smoothstep(0.84, 1.0, t);
        float radialScale = mix(0.08, 1.0, slam) * (1.0 - 0.94 * close);
        point.xz *= radialScale;
        `
        }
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
        vTipH = instTipH;
        vGroundHit = instHit;
        vColumn = vec3(x, uv.y, instAge);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec3 vColumn;
      varying float vFacet;
      varying float vTipH;
      varying float vGroundHit;
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;

      vec3 prismSpectrum(float u) {
        vec3 cyan = vec3(0.10, 0.88, 1.00);
        vec3 violet = vec3(0.55, 0.28, 1.00);
        vec3 magenta = vec3(1.00, 0.20, 0.62);
        vec3 gold = vec3(1.00, 0.82, 0.24);
        float f = fract(u);
        vec3 c = mix(cyan, violet, smoothstep(0.0, 0.34, f));
        c = mix(c, magenta, smoothstep(0.30, 0.66, f));
        c = mix(c, gold, smoothstep(0.62, 0.88, f));
        c = mix(c, cyan, smoothstep(0.84, 1.0, f));
        return c;
      }

      void main() {
        float x = vColumn.x;
        float h = vColumn.y;
        float age = vColumn.z;
        float d = clamp(abs(x), 0.0, 1.0);

        vec3 pureWhite = vec3(0.92, 0.90, 0.90);
        ${
          guide
            ? `
        // Razor-crisp optical targeting hairline descending from the prism apex
        float charge = smoothstep(0.9, 3.0, age);
        float aa = clamp(fwidth(x), 0.025, 0.45);
        float spine = 1.0 - smoothstep(0.10, 0.10 + aa, d);
        float sheath = (1.0 - smoothstep(0.42, 0.42 + aa, d)) * (1.0 - spine);

        // Descending focus pulse along the vertical filament
        float pulsePos = fract(-age * (1.35 + charge * 2.2));
        float pulse = exp(-abs(h - pulsePos) * 14.0) * smoothstep(0.15, 0.55, charge);
        float anchors = exp(-h * 28.0) + exp((h - 1.0) * 28.0);

        vec3 spectrum = prismSpectrum(h * 0.5 - uTime * 0.4 + d * 0.3);
        vec3 rayHue = mix(mix(vec3(0.22, 0.86, 1.0), spectrum, 0.55), uEnergyColor, uHasTint * 0.85);
        vec3 tint = mix(rayHue, pureWhite, clamp(spine * (0.45 + 0.25 * charge) + pulse * 0.45 + anchors * 0.50, 0.0, 0.82));

        float alpha = clamp(spine * (0.58 + 0.20 * charge) + sheath * 0.30 + pulse * 0.45 + anchors * 0.62, 0.0, 0.75);
        alpha *= smoothstep(0.0, 0.16, age);
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(tint, alpha);
        `
            : `
        // Optical Prismatic Beam: crisp core spine + vivid spectral dispersion fringes (M2 luminance budget)
        float drop = 1.0 - h;
        float t = age;

        float hotSpine = exp(-d * d * 24.0);
        float coreBody = exp(-d * d * 5.2);
        float rimFade = 1.0 - smoothstep(0.68, 0.98, d);
        float wave = 0.90 + 0.10 * sin(drop * 28.0 - uTime * 30.0);

        // Subtle fast descending light rings
        float ring = exp(-abs(fract(drop * 3.0 - t * 6.2) - 0.5) * 18.0);

        float specU = d * 0.85 + drop * 0.28 - uTime * 0.85 + vFacet * 0.12;
        vec3 rainbow = prismSpectrum(specU);
        vec3 tintedEdge = mix(rainbow, mix(uEnergyColor * 0.90, pureWhite, 0.18), uHasTint);

        float fringeBand = smoothstep(0.08, 0.58, d) * (1.0 - hotSpine);
        vec3 col = mix(pureWhite * wave * 0.92, tintedEdge * wave, fringeBand * 0.92);
        col = mix(col, pureWhite, clamp(hotSpine * 0.72 + ring * 0.22 * coreBody, 0.0, 0.88));

        // Calibrated base impact glow once the beam reaches the arena floor (or sharp leading spear tip in flight)
        float baseBloom = smoothstep(0.16, 0.0, h);
        col = mix(col, pureWhite, baseBloom * (0.18 + 0.22 * vGroundHit));

        float tipH = clamp(vTipH, 0.35, 0.98);
        float closeFade = 1.0 - smoothstep(0.86, 1.0, t);
        float topFade = 1.0 - smoothstep(tipH, 1.0, h);
        float endFade = smoothstep(0.0, 0.025, h) * topFade;
        float alpha = clamp((coreBody * 0.76 + hotSpine * 0.80 + ring * 0.18) * rimFade * closeFade * endFade, 0.0, 0.80);
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col, alpha);
        `
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
}
