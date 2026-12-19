import * as THREE from 'three';

const TRAIL_OPTICAL_SPECTRUM = `
  vec3 trailSpectrum(float u) {
    vec3 c0 = vec3(1.00, 0.24, 0.34);
    vec3 c1 = vec3(1.00, 0.62, 0.14);
    vec3 c2 = vec3(0.99, 0.94, 0.36);
    vec3 c3 = vec3(0.24, 0.92, 0.72);
    vec3 c4 = vec3(0.22, 0.72, 1.00);
    vec3 c5 = vec3(0.68, 0.42, 1.00);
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
 * Deep parallax obsidian ground chasm ("faille profonde") carved into the arena floor.
 * Uses screen-space world derivatives (dFdx/dFdy) + view direction to project 3 recessed
 * terraced canyon strata and a blazing prismatic plasma core roaring from the abyss below.
 */
export function createTrailGroundMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uEnergyColor: { value: new THREE.Color(0xffffff) },
        uSlabColor: { value: new THREE.Color(0x3a3e48) },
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
    side: THREE.DoubleSide,
    vertexShader: `
      #include <fog_pars_vertex>
      attribute vec4 aTrailState;
      varying vec2 vUv;
      varying vec4 vTrailState;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vTrailState = aTrailState;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec2 vUv;
      varying vec4 vTrailState;
      varying vec3 vWorldPos;
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform vec3 uSlabColor;
      uniform float uHasTint;

      ${TRAIL_OPTICAL_SPECTRUM}

      float hash1(float n) {
        return fract(sin(n) * 43758.5453123);
      }

      float vnoise(float x) {
        float i = floor(x);
        float f = fract(x);
        float u = f * f * (3.0 - 2.0 * f);
        return mix(hash1(i), hash1(i + 1.0), u);
      }

      float crispTick(vec2 p, vec2 a, vec2 b, float progress, float wStart, float wEnd) {
        if (progress <= 0.005) return 0.0;
        vec2 tip = mix(a, b, clamp(progress, 0.0, 1.0));
        vec2 pa = p - a;
        vec2 ba = tip - a;
        float len2 = dot(ba, ba);
        if (len2 < 1e-6) return 0.0;
        float h = clamp(dot(pa, ba) / len2, 0.0, 1.0);
        float d = length(pa - ba * h);
        float w = mix(wStart, wEnd, h);
        float aa = clamp(fwidth(p.x) * 0.85, 0.004, 0.03);
        return (1.0 - smoothstep(0.0, w + aa, d)) * min(1.0, 2.0 * w / aa);
      }

      void main() {
        float lifeRatio = clamp(vTrailState.x, 0.0, 1.0);
        float age = vTrailState.y;
        float mode = vTrailState.z;
        float isScorch = step(0.5, mode) * step(mode, 1.5);
        float isCage = step(1.5, mode) * step(mode, 2.5);
        float isTension = step(2.5, mode) * step(mode, 3.5);
        float isWeave = step(3.5, mode) * step(mode, 4.5);

        // Rapid tectonic split-open + smooth end closure
        float growT = clamp(age / 0.36, 0.0, 1.0);
        float openCurve = 1.0 - pow(1.0 - growT, 2.6);
        float closeEnv = smoothstep(0.0, 0.22, lifeRatio);
        float openAmt = openCurve * closeEnv;
        if (openAmt < 0.004) discard;

        float signedX = vUv.x - 0.5;
        float u = vUv.y * 14.0;
        float taper = 1.0 - smoothstep(0.04, 1.0, abs(vTrailState.w));

        // Organic tectonic jagged fracture path & variable canyon width
        float jagCenter = (vnoise(u * 1.45 + 3.1) - 0.5) * 0.042 + (vnoise(u * 3.7 + 11.4) - 0.5) * 0.018;
        float jagL = (vnoise(u * 2.2 + 1.7) - 0.5) * 0.044;
        float jagR = (vnoise(u * 2.2 + 9.3) - 0.5) * 0.044;
        float sx = signedX - jagCenter;
        float edgeJag = sx < 0.0 ? jagL : jagR;
        float absX = abs(sx);

        float chasmHalfW = (0.155 + edgeJag + 0.024 * isScorch + 0.048 * isCage) * openAmt * taper;
        float lipHalfW = chasmHalfW + 0.032 * openAmt * taper;

        // Parallax view projection across the chasm width for true recessed 3D canyon depth
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 dPdx = dFdx(vWorldPos);
        vec3 dPdy = dFdy(vWorldPos);
        float dUdx = dFdx(vUv.x);
        float dUdy = dFdy(vUv.x);
        vec3 acrossVec = dPdx * dUdx + dPdy * dUdy;
        float acrossLen = length(acrossVec);
        vec3 acrossDir = acrossLen > 1e-5 ? acrossVec / acrossLen : vec3(1.0, 0.0, 0.0);
        float viewParallax = clamp(dot(V, acrossDir) / max(0.32, abs(V.y)), -1.15, 1.15);

        // Three recessed depth strata shifted along the view vector inside the chasm mouth
        float chasmMask = 1.0 - smoothstep(max(0.003, chasmHalfW * 0.88), chasmHalfW + 0.007, absX);
        float sxL1 = sx - viewParallax * 0.048 * openAmt;
        float sxL2 = sx - viewParallax * 0.102 * openAmt;
        float sxCore = sx - viewParallax * 0.150 * openAmt;

        float strata1Mask = (1.0 - smoothstep(max(0.002, chasmHalfW * 0.68), chasmHalfW * 0.86, abs(sxL1))) * chasmMask;
        float strata2Mask = (1.0 - smoothstep(max(0.002, chasmHalfW * 0.42), chasmHalfW * 0.62, abs(sxL2))) * chasmMask;
        float coreDist = abs(sxCore) / max(0.015, chasmHalfW);
        float deepCoreMask = exp(-coreDist * coreDist * 9.5) * chasmMask;
        float deepRibbon = exp(-coreDist * coreDist * 32.0) * chasmMask;

        // Subtle fractured obsidian lip + radiating tectonic hairline floor cracks outside the chasm
        float lipBevel = (1.0 - smoothstep(lipHalfW * 0.84, lipHalfW + 0.009, absX)) * (1.0 - chasmMask * 0.92);
        float innerCliffRim = (1.0 - smoothstep(0.002, 0.014, abs(absX - chasmHalfW))) * openAmt * taper;

        float crackPhase = u * 0.65;
        float crackCell = floor(crackPhase);
        float crackSeed = hash1(crackCell * 31.7 + 1.9);
        float side = mix(-1.0, 1.0, step(0.5, crackSeed));
        vec2 cp = vec2(sx * side, fract(crackPhase));
        vec2 cRoot = vec2(chasmHalfW + 0.008, 0.26);
        vec2 cMid = cRoot + vec2(0.065 + 0.055 * crackSeed, 0.16);
        vec2 cTip = cMid + vec2(0.055 + 0.05 * hash1(crackCell * 73.1), 0.24 * (crackSeed > 0.5 ? 1.0 : -0.6));
        float crackGrow = smoothstep(0.10, 0.72, growT);
        float crack1 = crispTick(cp, cRoot, cMid, crackGrow, 0.008, 0.0045);
        float crack2 = crispTick(cp, cMid, cTip, smoothstep(0.35, 1.0, crackGrow), 0.0045, 0.0018);
        float floorCrack = clamp(crack1 + crack2, 0.0, 1.0) * (1.0 - chasmMask);

        // Prismatic magma/energy palette deep inside the chasm
        vec3 bifrostSpec = trailSpectrum(vUv.y * 1.35 + sxCore * 3.8 - uTime * 0.72);
        vec3 cageSpec = mix(vec3(0.10, 0.92, 1.0), trailSpectrum(vUv.y * 1.15 + uTime * 0.55), 0.42);
        vec3 tensionSpec = mix(vec3(1.0, 0.20, 0.36), vec3(1.0, 0.76, 0.22), 0.45 + 0.45 * sin(u * 2.4 - uTime * 5.0));
        vec3 weaveSpec = mix(vec3(0.72, 0.34, 1.0), vec3(0.14, 0.94, 0.84), 0.5 + 0.5 * cos(vUv.y * 14.0 + uTime * 4.5));

        vec3 baseEnergy = isCage > 0.5
          ? cageSpec
          : isTension > 0.5
            ? tensionSpec
            : isWeave > 0.5
              ? weaveSpec
              : bifrostSpec;
        vec3 energyCol = mix(baseEnergy, mix(baseEnergy, uEnergyColor * 1.25, 0.52), uHasTint);

        // Surging plasma waves & fracture flash traveling down the chasm
        float surge = pow(0.5 + 0.5 * sin(vUv.y * 20.0 - uTime * 8.5 + vnoise(u * 3.0) * 2.5), 3.0);
        float leadFlash = (1.0 - smoothstep(0.0, 0.42, age)) * exp(-absX * 14.0) * 0.95;

        // Obsidian stepped canyon walls: top shelf -> dark basalt -> abyssal void -> incandescent core
        vec3 lipInk = vec3(0.042, 0.045, 0.058);
        vec3 wallUpper = mix(uSlabColor * 0.36, vec3(0.12, 0.13, 0.17), 0.55);
        vec3 wallMid = vec3(0.052, 0.056, 0.082);
        vec3 wallAbyss = vec3(0.014, 0.015, 0.026);

        // Directional highlight on the wall facing the light vs shadow wall
        float wallLight = smoothstep(-0.04, 0.04, sx * sign(viewParallax + 0.001));
        vec3 canyonCol = mix(wallUpper * 0.78, wallUpper * 1.25, wallLight);
        canyonCol = mix(canyonCol, wallMid, strata1Mask);
        canyonCol = mix(canyonCol, wallAbyss, strata2Mask);

        // Glowing veins reflected up the canyon walls from the plasma floor below
        float cliffBounce = (strata1Mask * 0.22 + strata2Mask * 0.45) * (0.65 + 0.35 * surge);
        canyonCol += energyCol * cliffBounce * 0.92;

        // Roaring incandescent plasma core at the bottom of the chasm
        vec3 hdrCore = energyCol * (1.75 + surge * 0.65);
        vec3 hotWhite = vec3(1.0, 0.995, 0.96) * 1.65;
        canyonCol = mix(canyonCol, hdrCore, clamp(deepCoreMask * 0.95, 0.0, 1.0));
        canyonCol = mix(canyonCol, hotWhite, clamp(deepRibbon * 0.92 + leadFlash * 0.75, 0.0, 1.0));

        // Soft ambient glow bleeding onto the fractured concrete lip
        float lipGlow = exp(-absX * absX * 42.0) * openAmt * taper * 0.46;
        vec3 col = mix(energyCol * 1.15, lipInk, clamp(lipBevel * 0.92, 0.0, 1.0));
        col = mix(col, canyonCol, clamp(chasmMask, 0.0, 1.0));
        col = mix(col, mix(lipInk, energyCol * 1.25, 0.25 + 0.35 * surge), floorCrack * 0.92);
        col = mix(col, lipInk, clamp(innerCliffRim * 0.78, 0.0, 1.0));
        col += energyCol * (lipGlow * 0.36 + leadFlash * 0.45);

        float endFade = 1.0 - smoothstep(0.06, 1.0, abs(vTrailState.w));
        float rawAlpha = clamp(
          chasmMask * 0.98 +
            lipBevel * 0.90 +
            innerCliffRim * 0.85 +
            floorCrack * 0.86 +
            lipGlow * 0.65 +
            leadFlash * 0.85,
          0.0,
          0.99
        );
        float alpha = endFade * smoothstep(0.0, 0.32, growT) * rawAlpha * closeEnv;
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }
    `,
  });
}

/**
 * Low, spike-free additive rising abyssal light-mist and drifting plasma embers
 * emerging smoothly out of the deep ground chasm.
 */
export function createTrailCurtainMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uEnergyColor: { value: new THREE.Color(0xffffff) },
      uHasTint: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec4 aTrailState;
      varying vec2 vUv;
      varying vec4 vTrailState;
      void main() {
        vUv = uv;
        vTrailState = aTrailState;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec4 vTrailState;
      uniform float uTime;
      uniform vec3 uEnergyColor;
      uniform float uHasTint;

      ${TRAIL_OPTICAL_SPECTRUM}

      float mHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float mNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mHash(i), mHash(i + vec2(1.0, 0.0)), u.x),
          mix(mHash(i + vec2(0.0, 1.0)), mHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        float lifeRatio = clamp(vTrailState.x, 0.0, 1.0);
        float age = vTrailState.y;
        float mode = vTrailState.z;
        float isCage = step(1.5, mode) * step(mode, 2.5);
        float isTension = step(2.5, mode) * step(mode, 3.5);
        float isWeave = step(3.5, mode) * step(mode, 4.5);

        float growT = clamp(age / 0.40, 0.0, 1.0);
        float easeGrow = 1.0 - pow(1.0 - growT, 2.5);
        float closeEnv = smoothstep(0.0, 0.22, lifeRatio);
        float openAmt = easeGrow * closeEnv;
        if (openAmt < 0.01) discard;

        float h = clamp(vUv.y, 0.0, 1.0);

        // Smooth organic rising luminous vapor & vertical light wisps (zero hard spikes)
        float n1 = mNoise(vec2(vUv.x * 16.0, h * 3.2 - uTime * 1.4));
        float n2 = mNoise(vec2(vUv.x * 34.0 + 4.3, h * 5.8 - uTime * 2.4));
        float wisp = smoothstep(0.28, 0.85, n1 * 0.65 + n2 * 0.35);

        float baseSeam = exp(-h * 7.8) * 0.95;
        float risingGlow = pow(1.0 - h, 2.1) * (0.20 + 0.58 * wisp);

        // Tiny drifting sparks rising out of the fissure
        vec2 sparkGrid = vec2(vUv.x * 42.0, h * 5.5 - uTime * 2.2);
        vec2 sCell = floor(sparkGrid);
        vec2 sLocal = fract(sparkGrid) - 0.5;
        float sSeed = mHash(sCell);
        vec2 sOff = vec2((sSeed - 0.5) * 0.55, (fract(sSeed * 19.7) - 0.5) * 0.55);
        float sDist = length(sLocal - sOff);
        float spark = step(0.76, sSeed) * smoothstep(0.15, 0.02, sDist) * (1.0 - h * 0.72);

        vec3 baseSpec = trailSpectrum(vUv.x * 1.35 + h * 0.35 - uTime * 0.65);
        vec3 modeTint = isCage > 0.5
          ? mix(vec3(0.14, 0.92, 1.0), baseSpec, 0.42)
          : isTension > 0.5
            ? mix(vec3(1.0, 0.24, 0.38), vec3(1.0, 0.80, 0.24), h)
            : isWeave > 0.5
              ? mix(vec3(0.72, 0.36, 1.0), vec3(0.16, 0.94, 0.84), 0.5 + 0.5 * sin(vUv.x * 14.0))
              : baseSpec;
        vec3 tint = mix(modeTint, mix(modeTint, uEnergyColor * 1.25, 0.52), uHasTint) * 1.32;

        vec3 col = tint * (0.72 + baseSeam * 0.55) + vec3(1.0, 0.995, 0.96) * (baseSeam * 0.42 + spark * 1.15);

        float endFade = 1.0 - smoothstep(0.06, 1.0, abs(vTrailState.w));
        float topSoftFade = smoothstep(1.0, 0.68, h);
        float alpha = clamp((baseSeam * 0.56 + risingGlow * 0.42 + spark * 0.82) * topSoftFade * openAmt * endFade, 0.0, 0.82);
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}
