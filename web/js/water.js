// Wasser: Wellen aus einem Seegangsspektrum (JONSWAP mit Dispersion), Fresnel-Spiegelung des Himmels,
// Glitzern der Sonne, Tiefenfarbe aus dem Geländeprofil, Schaum am Ufer und auf den Kämmen.
import * as THREE from './lib/three.module.min.js';
import { HALF } from './config.js';
import { SKYU, SKY_GLSL } from './atmos.js';
import { noiseTexture } from './gfx.js';

const NW = 36;
const TILE = 88; // Kantenlänge einer Wellenkachel in Metern

export class WaveField {
  constructor(size = 256) {
    // Wellen mit ganzzahligen Wellenzahlen (kachelbar), Amplituden nach JONSWAP, Richtung um den Wind gestreut
    let seed = 4711;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const G = 9.81, kp = (2 * Math.PI) / 26, wp = Math.sqrt(G * kp);
    this.waves = [];
    let sum = 0;
    for (let i = 0; i < NW; i++) {
      const len = 2.2 * Math.pow(17, i / (NW - 1)) * (0.93 + rnd() * 0.14); // Radius im Wellenzahlraum
      const ang = 0.6 + (rnd() + rnd() + rnd() - 1.5) * 1.5;
      const m = Math.round(Math.cos(ang) * len), n = Math.round(Math.sin(ang) * len);
      if (!m && !n) { i--; continue; }
      const k = (2 * Math.PI * Math.hypot(m, n)) / TILE, w = Math.sqrt(G * k);
      const sg = w <= wp ? 0.07 : 0.09, pk = Math.pow(3.3, Math.exp(-((w - wp) ** 2) / (2 * sg * sg * wp * wp)));
      const S = Math.pow(w, -5) * Math.exp(-1.25 * Math.pow(wp / w, 4)) * pk;
      const a = Math.sqrt(S * w * 0.12);            // Bandbreite wächst mit w (logarithmisch verteilt)
      sum += (a * k) ** 2 / 2;
      this.waves.push({ m, n, a, k, w, ph: rnd() * 6.2832 });
    }
    const f = 1 / Math.sqrt(sum);                  // auf mittlere Neigung 1 normiert, die Stärke kommt je Gewässer
    this.arr = this.waves.map((q) => { q.a *= f; return new THREE.Vector4(q.m, q.n, q.a, 0); });
    this.rt = new THREE.WebGLRenderTarget(size, size, {
      type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping,
    });
    this.rt.texture.anisotropy = 4;
    this.mat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, toneMapped: false, uniforms: { w: { value: this.arr } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform vec4 w[${NW}]; varying vec2 vUv;
        void main(){
          vec2 s = vec2(0.0); float h = 0.0, j = 0.0;
          for (int i = 0; i < ${NW}; i++) {
            float ph = 6.2831853 * dot(w[i].xy, vUv) - w[i].w;
            float k = length(w[i].xy) * ${((2 * Math.PI) / TILE).toFixed(6)};
            float c = cos(ph), sn = sin(ph);
            s -= normalize(w[i].xy) * (w[i].z * k * sn); h += w[i].z * c; j += w[i].z * k * c;
          }
          gl_FragColor = vec4(s, h, j);
        }`,
    });
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat));
    this.cam = new THREE.Camera();
  }
  update(renderer, t) {
    for (let i = 0; i < NW; i++) this.arr[i].w = (this.waves[i].w * t + this.waves[i].ph) % 6.2831853;
    const old = renderer.getRenderTarget();
    renderer.setRenderTarget(this.rt);
    renderer.render(this.scene, this.cam);
    renderer.setRenderTarget(old);
  }
}

// Geländehöhen als Textur (für Wassertiefe und Uferschaum)
function heightTexture(world) {
  const N = world.N, d = new Uint16Array(N * N);
  for (let i = 0; i < N * N; i++) d[i] = THREE.DataUtils.toHalfFloat(Math.max(-60, Math.min(60, world.h[i])));
  const t = new THREE.DataTexture(d, N, N, THREE.RedFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

// Gewässer je Karte: amp = mittlere Wellenneigung, clear = Sichttiefe in m, shallow = Farbe über hellem Grund, caps = Schaumkronen
const KIND = {
  sardinia: { amp: 0.115, clear: 5.5, shallow: 0x3fb5b0, caps: 0.55 },
  norway: { amp: 0.1, clear: 2.6, shallow: 0x3c6a70, caps: 0.4 },
  flood: { amp: 0.075, clear: 0.8, shallow: 0x8a7550, caps: 0.12 },
  vietnam: { amp: 0.05, clear: 1.2, shallow: 0x7f7448, caps: 0 },
  def: { amp: 0.05, clear: 1.5, shallow: 0x6a8474, caps: 0 },
};
export const WATERU = { uWave: { value: null }, uAmp: { value: 0.05 }, uWT: { value: 0 } };
// gemeinsame Wellenneigung (Wasseroberfläche und Bildschirm-Spiegelung)
export const WAVE_GLSL = `
uniform sampler2D uWave; uniform float uAmp;
vec4 waveAt(vec2 p){
  vec4 a = texture2D(uWave, p / ${TILE.toFixed(1)});
  vec4 b = texture2D(uWave, vec2(p.x * 0.8 + p.y * 0.6, p.y * 0.8 - p.x * 0.6) / 19.0 + 0.31);
  vec4 c = texture2D(uWave, vec2(p.x * 0.28 - p.y * 0.96, p.y * 0.28 + p.x * 0.96) / 311.0);
  vec2 sb = vec2(b.x * 0.8 - b.y * 0.6, b.y * 0.8 + b.x * 0.6), sc = vec2(c.x * 0.28 + c.y * 0.96, c.y * 0.28 - c.x * 0.96);
  return vec4((a.xy * 0.72 + sb * 0.55 + sc * 0.3) * uAmp, a.z, a.w + 0.4 * b.w);
}`;

export function oceanMaterial(mesh, world, id) {
  const m = mesh.material, K = KIND[id] || KIND.def;
  WATERU.uAmp.value = K.amp; mesh.userData.amp = K.amp;
  m.normalMap = null; m.envMap = null;
  const own = { uHgt: { value: heightTexture(world) }, uHalf: { value: HALF }, uClear: { value: K.clear }, uShallow: { value: new THREE.Color(K.shallow) }, uCaps: { value: K.caps }, uNoiseO: { value: noiseTexture() } };
  {
    // Alphakanal der Szene auf 0 setzen: daran erkennt die Nachbearbeitung Wasserflächen (sie schaltet dafür m.blending um)
    m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor;
    m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.ZeroFactor;
  }
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, SKYU, WATERU, own);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWP; uniform sampler2D uHgt; uniform float uHalf; uniform float uClear; uniform vec3 uShallow; uniform float uCaps; uniform float uWT; uniform sampler2D uNoiseO;
        ${SKY_GLSL}
        ${WAVE_GLSL}`)
      .replace('#include <normal_fragment_begin>', `
        vec2 huv = (vWP.xz / uHalf) * 0.5 + 0.5;
        float inside = step(max(abs(vWP.x), abs(vWP.z)), uHalf);
        float wDepth = inside > 0.5 ? max(-texture2D(uHgt, huv * (256.0 / 257.0) + 0.5 / 257.0).r, 0.0) : 14.0;
        float wDist = length(vWP - cameraPosition);
        vec4 wv = waveAt(vWP.xz);
        wv.xy *= 0.35 + 0.65 * smoothstep(0.0, 2.5, wDepth);
        vec3 wN = normalize(vec3(-wv.x, 1.0, -wv.y));
        float faceDirection = 1.0;
        vec3 normal = normalize((viewMatrix * vec4(wN, 0.0)).xyz);
        vec3 nonPerturbedNormal = normal;
        // Tiefenfarbe: flach hell und durchsichtig, tief satt und dunkel
        float wd = 1.0 - exp(-wDepth / uClear);
        diffuseColor.rgb = mix(uShallow, diffuseColor.rgb * 0.62, wd);
        diffuseColor.a = mix(0.18, diffuseColor.a, smoothstep(0.0, 0.85, wd));`)
      .replace('#include <normal_fragment_maps>', '')
      .replace('#include <opaque_fragment>', `
        {
          vec3 wV = normalize(cameraPosition - vWP);
          float cosV = max(dot(wN, wV), 0.02);
          // Wellen kleiner als ein Bildpunkt: Rauheit senkt die Spiegelung bei flachem Blick
          float rough = uAmp * smoothstep(80.0, 1800.0, wDist);
          float F = 0.02 + 0.98 * pow(1.0 - cosV, 5.0) / (1.0 + rough * 9.0);
          vec3 wR = reflect(-wV, wN); wR.y = abs(wR.y) + rough * 0.6; wR = normalize(wR);
          vec3 body = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
          vec3 refl = skyCol(wR);
          vec3 lit = vec3(0.0);
          #if NUM_DIR_LIGHTS > 0
            // Durchleuchtete Kämme und Sonnenglitzern
            vec3 L = normalize((vec4(directionalLights[0].direction, 0.0) * viewMatrix).xyz);
            vec3 Lc = directionalLights[0].color;
            body += uShallow * Lc * 0.05 * smoothstep(0.2, 2.2, wv.z) * wd;
            vec3 Hh = normalize(L + wV);
            float nh = max(dot(wN, Hh), 0.0);
            float r2 = 0.00035 + uAmp * uAmp * smoothstep(20.0, 900.0, wDist) * 0.9 + 0.0006;
            float dT = (nh * nh * (r2 - 1.0) + 1.0);
            float spec = r2 / (3.14159 * dT * dT);
            float Fh = 0.02 + 0.98 * pow(1.0 - max(dot(Hh, wV), 0.0), 5.0);
            lit += Lc * min(spec * Fh * 0.25, 9.0) * sunVis;
          #endif
          // Schaum: Uferlinie läuft auf und ab, Kronen auf steilen Wellen
          vec4 fn = texture2D(uNoiseO, vWP.xz / 13.0 + wv.xy * 0.6);
          float fine = texture2D(uNoiseO, vWP.xz / 3.1 - uWT * 0.013).a;
          float swash = 0.5 + 0.5 * sin(uWT * 0.7 + fn.r * 7.0 + wDepth * 5.0);
          float shore = (1.0 - smoothstep(0.05, 0.55 + 0.7 * swash, wDepth)) * smoothstep(0.35, 0.7, fine * 0.6 + fn.g * 0.55);
          shore *= inside * smoothstep(0.02, 0.09, uAmp) + 0.25;
          float caps = uCaps * smoothstep(1.7, 3.2, wv.w * (uAmp / 0.1)) * smoothstep(0.3, 0.75, fine) * smoothstep(1500.0, 200.0, wDist);
          float foam = clamp(shore * 0.75 + caps, 0.0, 1.0);
          vec3 foamC = (diffuseColor.rgb * 0.0 + vec3(0.8)) * (body / max(diffuseColor.rgb, vec3(0.03)));
          float al = diffuseColor.a;
          // Spiegelung liegt unabhängig von der Durchsichtigkeit obenauf
          float A = clamp(max(mix(al, 1.0, F), foam), 0.0, 1.0);
          vec3 col = body * al * (1.0 - F) + refl * F + lit;
          outgoingLight = mix(col / max(A, 0.05), foamC, foam);
          diffuseColor.a = A;
        }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'ocean';
  m.needsUpdate = true;
}
