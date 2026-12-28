// Gemeinsame Himmels- und Wolkenfunktionen (GLSL) und deren Uniforms.
// Himmel, Wasser, Spiegelungen und Wolken rechnen mit denselben Werten, damit am Horizont nichts auseinanderläuft.
import * as THREE from './lib/three.module.min.js';

export const SUN0 = new THREE.Vector3(-0.5, 1, 0.35).normalize();

// ein Satz Uniforms für alle (die Objekte werden geteilt, nicht kopiert)
export const SKYU = {
  top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, fogCol: { value: new THREE.Color() },
  sunDir: { value: SUN0.clone() }, sunCol: { value: new THREE.Color(1, 1, 1) }, glow: { value: 0 }, sunVis: { value: 1 },
};

const sl = Math.hypot(SUN0.x, SUN0.z);
// Dunstfarbe in Blickrichtung: exakt wie im Nebel der Materialien (setupLook)
export const HAZE_GLSL = `
vec3 hazeTint(vec3 fc, vec3 d){
  float az = dot(normalize(d.xz + vec2(1e-5)), vec2(${(SUN0.x / sl).toFixed(4)}, ${(SUN0.z / sl).toFixed(4)})) * 0.5 + 0.5;
  float hz = 1.0 - clamp(abs(d.y) * 2.5, 0.0, 1.0);
  return fc * mix(vec3(0.9, 0.95, 1.04), vec3(1.16, 1.08, 0.94), az * az) * (0.96 + 0.08 * hz);
}`;

export const SKY_GLSL = `
uniform vec3 top; uniform vec3 horizon; uniform vec3 fogCol; uniform vec3 sunDir; uniform vec3 sunCol; uniform float glow; uniform float sunVis;
${HAZE_GLSL}
// Himmelsfarbe (linear, ohne Sonnenscheibe): Dunst am Horizont geht nahtlos in die Luftperspektive des Geländes über
vec3 skyCol(vec3 d){
  float h = max(d.y, 0.0);
  vec3 haze = hazeTint(fogCol, d);
  vec3 low = mix(haze, hazeTint(horizon, d), smoothstep(0.0, 0.1, h));
  vec3 zen = top * mix(1.12, 0.72, smoothstep(0.1, 0.95, h));
  vec3 c = mix(low, zen, (1.0 - exp(-h * 3.4)) * 1.035);
  float lum = max(max(horizon.r, horizon.g), horizon.b);
  float s = max(dot(d, sunDir), 0.0), up = smoothstep(0.0, 0.07, h);
  // Streuung um die Sonne: breiter Hof und enger Kern
  c += sunCol * (pow(s, 6.0) * 0.14 + pow(s, 40.0) * 0.28 + pow(s, 400.0) * 0.7) * max(lum * lum, glow * 0.7) * sunVis * up;
  // Sonnenauf-/-untergang: warmes Leuchten auf der Sonnenseite, Gegendämmerung gegenüber
  if (glow > 0.001) {
    float az = dot(normalize(d.xz + vec2(1e-5)), normalize(sunDir.xz + vec2(1e-5))) * 0.5 + 0.5;
    c += sunCol * glow * (0.5 * pow(az, 3.0) * exp(-h * 7.0) + 0.3 * pow(s, 14.0)) * up;
    c += vec3(0.32, 0.2, 0.3) * glow * 0.3 * pow(1.0 - az, 2.0) * exp(-h * 4.0) * up;
  }
  return c;
}`;

// ------------------------------------------------------------ Wolken (kachelbares 3D-Rauschen)
// tex: Perlin-Worley-Rauschen (R: Form, G: feine Zellen), base/height: Wolkenschicht in Metern
const dummy = new THREE.Data3DTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, 1);
dummy.needsUpdate = true;
export const CLOUDU = {
  uCl: { value: dummy }, uClOff: { value: new THREE.Vector2() }, uClCover: { value: 0.4 }, uClBase: { value: 900 }, uClH: { value: 520 },
  uClSh: { value: 0 }, uTime: { value: 0 },
};
export const CLOUD_GLSL = `
uniform highp sampler3D uCl; uniform vec2 uClOff; uniform float uClCover; uniform float uClBase; uniform float uClH;
float cloudShape(vec3 p, float h){
  vec2 q = p.xz + uClOff;
  float big = texture(uCl, vec3(q / 9300.0, 0.37)).r;
  float n = texture(uCl, vec3(q.x / 2900.0, p.y / 2300.0, q.y / 2900.0)).r;
  float cov = clamp(uClCover + (big - 0.5) * 0.85, 0.0, 1.0);
  float prof = smoothstep(0.0, 0.1, h) * smoothstep(1.0, 0.3, h);
  return max(0.0, n * (0.55 + 0.45 * prof) * prof - (1.0 - cov) * 0.82);
}`;
// Wolkenschatten auf dem Boden (im Vertex-Shader, eine Abtastung)
export const CLOUDSHADOW_VERT = `
${CLOUD_GLSL}
uniform float uClSh; uniform vec3 uSunD; varying float vCS;
float cloudShadowAt(vec3 wp){
  if (uClSh < 0.01) return 1.0;
  float hm = uClBase + uClH * 0.3;
  vec3 q = wp + uSunD * ((hm - wp.y) / max(uSunD.y, 0.15));
  return 1.0 - uClSh * smoothstep(0.0, 0.16, cloudShape(q, 0.3));
}`;
export function cloudShadowUniforms(sh) {
  for (const k of ['uCl', 'uClOff', 'uClCover', 'uClBase', 'uClH', 'uClSh', 'uTime']) sh.uniforms[k] = CLOUDU[k];
  sh.uniforms.uSunD = SKYU.sunDir;
}

let cloudTex = null;
export function cloudTexture() {
  if (cloudTex) return cloudTex;
  const N = 48, data = new Uint8Array(N * N * N * 4);
  const H = (x, y, z, s) => { let h = (x * 374761393 + y * 668265263 + z * 1440662683 + s * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  // Gitterwerte vorab: Wertrauschen mit Periode p, Zellrauschen mit p Zellen je Kante
  const val = (p, s) => {
    const g = new Float32Array(p * p * p);
    for (let z = 0; z < p; z++) for (let y = 0; y < p; y++) for (let x = 0; x < p; x++) g[(z * p + y) * p + x] = H(x, y, z, s);
    return (x, y, z) => {
      x *= p / N; y *= p / N; z *= p / N;
      const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
      let u = x - X, v = y - Y, w = z - Z; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
      const X1 = (X + 1) % p, Y1 = (Y + 1) % p, Z1 = (Z + 1) % p;
      const a = g[(Z * p + Y) * p + X], b = g[(Z * p + Y) * p + X1], c = g[(Z * p + Y1) * p + X], d = g[(Z * p + Y1) * p + X1];
      const e = g[(Z1 * p + Y) * p + X], f = g[(Z1 * p + Y) * p + X1], i = g[(Z1 * p + Y1) * p + X], j = g[(Z1 * p + Y1) * p + X1];
      const k0 = a + (b - a) * u, k1 = c + (d - c) * u, k2 = e + (f - e) * u, k3 = i + (j - i) * u;
      const m0 = k0 + (k1 - k0) * v, m1 = k2 + (k3 - k2) * v;
      return m0 + (m1 - m0) * w;
    };
  };
  const cell = (p, s) => {
    const g = new Float32Array(p * p * p * 3);
    for (let z = 0, i = 0; z < p; z++) for (let y = 0; y < p; y++) for (let x = 0; x < p; x++, i += 3) { g[i] = H(x, y, z, s); g[i + 1] = H(x, y, z, s + 1); g[i + 2] = H(x, y, z, s + 2); }
    return (x, y, z) => {
      x *= p / N; y *= p / N; z *= p / N;
      const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
      let m = 9;
      for (let c = -1; c <= 1; c++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const i = ((((Z + c + p) % p) * p + ((Y + b + p) % p)) * p + ((X + a + p) % p)) * 3;
        const dx = X + a + g[i] - x, dy = Y + b + g[i + 1] - y, dz = Z + c + g[i + 2] - z, d = dx * dx + dy * dy + dz * dz;
        if (d < m) m = d;
      }
      return 1 - Math.min(1, Math.sqrt(m));
    };
  };
  const v1 = val(4, 1), v2 = val(8, 2), v3 = val(16, 3), w1 = cell(4, 11), w2 = cell(8, 21), w3 = cell(12, 31);
  for (let z = 0, i = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, i += 4) {
    const f = v1(x, y, z) * 0.55 + v2(x, y, z) * 0.3 + v3(x, y, z) * 0.15;
    const a = w1(x, y, z), b = w2(x, y, z), c = w3(x, y, z);
    const base = Math.max(0, Math.min(1, (f * 0.55 + a * 0.33 + b * 0.22 - 0.28) * 1.75));
    data[i] = base * 255; data[i + 1] = Math.max(0, Math.min(1, b * 0.55 + c * 0.45)) * 255; data[i + 2] = f * 255; data[i + 3] = 255;
  }
  cloudTex = new THREE.Data3DTexture(data, N, N, N);
  cloudTex.format = THREE.RGBAFormat;
  cloudTex.wrapS = cloudTex.wrapT = cloudTex.wrapR = THREE.RepeatWrapping;
  cloudTex.minFilter = cloudTex.magFilter = THREE.LinearFilter;
  cloudTex.needsUpdate = true;
  return cloudTex;
}
