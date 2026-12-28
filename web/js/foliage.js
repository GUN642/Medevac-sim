// Laub: aus den Kronenkörpern der Bäume werden Büschel aus Blattkarten erzeugt (prozedural, für alle Baumarten).
import * as THREE from './lib/three.module.min.js';
import { noiseTexture } from './gfx.js';
import { cloudShadowUniforms, CLOUDSHADOW_VERT, SKYU, SKY_GLSL } from './atmos.js';

let leafTex = null;
// links: Laubzweig, rechts: Nadelzweig (Helligkeit = Blattstruktur, Alpha = Umriss)
function leafTexture() {
  if (leafTex) return leafTex;
  const W = 512, H = 256, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true });
  let seed = 99;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 230; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * 98, px = 128 + Math.cos(a) * d, py = 128 + Math.sin(a) * d;
    const l = 13 + r() * 13, w = l * (0.36 + r() * 0.16), k = Math.round(112 + (i / 230) * 105 + r() * 38);
    x.save(); x.translate(px, py); x.rotate(a + (r() - 0.5) * 2.2);
    x.fillStyle = `rgb(${k},${k},${Math.round(k * 0.93)})`;
    x.beginPath(); x.moveTo(-l / 2, 0); x.quadraticCurveTo(0, -w, l / 2, 0); x.quadraticCurveTo(0, w, -l / 2, 0); x.fill();
    x.strokeStyle = `rgba(${k + 30},${k + 34},${k},0.55)`; x.lineWidth = 1.2; x.beginPath(); x.moveTo(-l / 2, 0); x.lineTo(l / 2, 0); x.stroke();
    x.restore();
  }
  x.save(); x.beginPath(); x.rect(256, 0, 256, 256); x.clip();
  // Zweig wie bei der Fichte: Mitteltrieb mit abstehenden, kürzer werdenden Seitentrieben, alle dicht benadelt
  const twig = (x0, y0, a, L, nl) => {
    for (let s = 0; s < L; s += 2.4) {
      const px = x0 + Math.cos(a) * s, py = y0 + Math.sin(a) * s, n = nl * (1 - (s / L) * 0.5), k = Math.round(92 + (s / L) * 100 + r() * 50);
      x.strokeStyle = `rgb(${k},${k},${k})`; x.lineWidth = 1.7;
      for (const q of [-1, 1]) { const t = a + q * (0.75 + r() * 0.35); x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(t) * n, py + Math.sin(t) * n); x.stroke(); }
    }
  };
  for (let i = 0; i < 13; i++) for (const q of [-1, 1]) { const f = i / 13, y = 244 - f * 205; twig(384, y, -Math.PI / 2 + q * (1.12 - f * 0.35 + (r() - 0.5) * 0.2), (112 - f * 82) * (0.8 + r() * 0.3), 11); }
  twig(384, 250, -Math.PI / 2, 238, 13);
  x.restore();
  // Randfarbe unter die durchsichtigen Bereiche legen (keine dunklen Säume in den Mip-Stufen)
  const im = x.getImageData(0, 0, W, H), D = im.data;
  for (let i = 0; i < D.length; i += 4) if (D[i + 3] < 12) { D[i] = D[i + 1] = D[i + 2] = 135; D[i + 3] = 0; }
  leafTex = new THREE.DataTexture(new Uint8Array(D.buffer.slice(0)), W, H, THREE.RGBAFormat);
  leafTex.minFilter = THREE.LinearMipmapLinearFilter; leafTex.magFilter = THREE.LinearFilter;
  leafTex.generateMipmaps = true; leafTex.anisotropy = 4; leafTex.needsUpdate = true;
  return leafTex;
}

// geo: zusammengefasster Baum (Position, Normale, Farbe; ohne Index). n: Zahl der Blattkarten.
// test: eigene Auswahl der Laubflächen (z. B. kahle Zweige), sonst nach Farbe
export function leafCards(geo, n, needle = false, test = null) {
  const src = geo.index ? geo.toNonIndexed() : geo;
  const P = src.attributes.position.array, N = src.attributes.normal.array, C = src.attributes.color.array, tris = P.length / 9;
  const leaf = [], cum = [];
  let area = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), nn = new THREE.Vector3();
  for (let t = 0; t < tris; t++) {
    const o = t * 9, r = C[o], g = C[o + 1], bl = C[o + 2];
    if (test ? !test(P, o, r, g, bl) : !(g >= r * 0.97 && g >= bl * 0.85) || (!needle && bl > g * 0.92 && g > 0.35)) continue;
    a.fromArray(P, o); b.fromArray(P, o + 3).sub(a); c.fromArray(P, o + 6).sub(a);
    area += b.cross(c).length() * 0.5; leaf.push(t); cum.push(area);
  }
  const cnt = leaf.length ? n : 0, total = P.length + cnt * 18;
  const p2 = new Float32Array(total), n2 = new Float32Array(total), c2 = new Float32Array(total), l2 = new Float32Array((total / 3) * 3);
  p2.set(P); n2.set(N); c2.set(C);
  const size = Math.sqrt(area / Math.max(1, n)) * (needle ? 1.2 : 1.75);
  // Kern: etwas nach innen und dunkler, damit die Krone Tiefe bekommt
  for (const t of leaf) for (let k = 0; k < 3; k++) {
    const o = t * 9 + k * 3, s = size * (needle ? 0.16 : 0.3);
    for (let q = 0; q < 3; q++) { p2[o + q] -= N[o + q] * s * (q === 1 ? 0.6 : 1); c2[o + q] *= 0.5; }
  }
  let seed = 1234567;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const u = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Vector3(), col = [0, 0, 0];
  for (let i = 0; i < cnt; i++) {
    const w = ((i + rnd()) / cnt) * area;
    let lo = 0, hi = cum.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < w) lo = m + 1; else hi = m; }
    const o = leaf[lo] * 9;
    let b1 = rnd(), b2 = rnd(); if (b1 + b2 > 1) { b1 = 1 - b1; b2 = 1 - b2; }
    const b0 = 1 - b1 - b2;
    q.set(0, 0, 0); nn.set(0, 0, 0); col[0] = col[1] = col[2] = 0;
    for (let k = 0; k < 3; k++) { const f = k === 0 ? b0 : k === 1 ? b1 : b2, j = o + k * 3; q.x += P[j] * f; q.y += P[j + 1] * f; q.z += P[j + 2] * f; nn.x += N[j] * f; nn.y += N[j + 1] * f; nn.z += N[j + 2] * f; for (let e = 0; e < 3; e++) col[e] += C[j + e] * f; }
    nn.normalize();
    q.addScaledVector(nn, -size * 0.12);
    // Kartenebene: Normale zur Seite gekippt; Karten stehen also schräg aus der Krone heraus
    a.set(rnd() - 0.5, (rnd() - 0.5) * 0.7, rnd() - 0.5).normalize().multiplyScalar(needle ? 0.55 : 0.95).add(nn).normalize();
    u.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(a).normalize(); v.crossVectors(a, u);
    const s = size * (0.75 + rnd() * 0.55) * 0.5, k = 0.86 + rnd() * 0.3, z = P.length + i * 18;
    const corner = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    for (let e = 0; e < 6; e++) {
      const [cu, cv] = corner[e], y = z + e * 3;
      p2[y] = q.x + (u.x * cu + v.x * cv) * s; p2[y + 1] = q.y + (u.y * cu + v.y * cv) * s; p2[y + 2] = q.z + (u.z * cu + v.z * cv) * s;
      n2[y] = nn.x; n2[y + 1] = nn.y; n2[y + 2] = nn.z;
      for (let h = 0; h < 3; h++) c2[y + h] = Math.min(1, col[h] * k * 1.15);
      l2[y] = 1; l2[y + 1] = ((cu + 1) / 2 + (needle ? 1 : 0)) * 0.5; l2[y + 2] = (cv + 1) / 2;
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(p2, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(n2, 3));
  out.setAttribute('color', new THREE.BufferAttribute(c2, 3));
  out.setAttribute('aLeaf', new THREE.BufferAttribute(l2, 3));
  out.computeBoundingSphere();
  return out;
}

const SWAY = `
  #ifdef USE_INSTANCING
    vec2 tp = instanceMatrix[3].xz;
  #else
    vec2 tp = vec2(0.0);
  #endif
  {
    float hgt = max(position.y, 0.0), ph = dot(tp, vec2(0.071, 0.053));
    transformed.x += sin(uTime * 1.1 + ph) * hgt * hgt * 0.0007;
    transformed.z += cos(uTime * 0.9 + ph * 1.3) * hgt * hgt * 0.0005;
    transformed += aLeaf.x * 0.07 * vec3(sin(uTime * 2.7 + ph + position.x * 1.9), sin(uTime * 3.3 + position.z * 2.1), cos(uTime * 2.3 + position.y * 1.7));
  }`;

export function foliageMaterial() {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uNoise = { value: noiseTexture() }; sh.uniforms.uLeaf = { value: leafTexture() };
    cloudShadowUniforms(sh); Object.assign(sh.uniforms, SKYU);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec3 aLeaf; varying vec3 vLeaf; varying vec3 vLP; uniform float uTime;\n${CLOUDSHADOW_VERT}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvLP = position; vLeaf = aLeaf;${SWAY}\nvCS = cloudShadowAt((modelMatrix * vec4(tp.x, 0.0, tp.y, 1.0)).xyz);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#define FOG_SKY\n#include <common>\n' + SKY_GLSL + 'uniform sampler2D uNoise; uniform sampler2D uLeaf; varying vec3 vLP; varying vec3 vLeaf; varying float vCS;')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float isLeaf = step(vColor.r * 0.97, vColor.g) * step(vColor.b * 0.85, vColor.g);
        {
          float card = step(0.5, vLeaf.x), tx = 1.0, vd = length(vViewPosition);
          // Kamera in der Krone: Kern von innen unsichtbar, nahe Blätter lösen sich auf
          if (card < 0.5 && !gl_FrontFacing) discard;
          if (isLeaf > 0.5 && vd < 7.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > (vd - 2.0) / 5.0) discard;
          if (card > 0.5) {
            vec4 lt = texture2D(uLeaf, vLeaf.yz);
            float mip = max(length(dFdx(vLeaf.yz) * vec2(512.0, 256.0)), length(dFdy(vLeaf.yz) * vec2(512.0, 256.0)));
            if (lt.a * (1.0 + 0.22 * max(log2(max(mip, 1.0)), 0.0)) < 0.42) discard;
            tx = lt.r * 1.9;
          }
          float n1 = texture2D(uNoise, vLP.xz * 0.11 + vLP.y * 0.07).b;
          float cl = smoothstep(0.28, 0.72, n1);
          float k = (0.82 + 0.55 * cl) * 1.45 * tx;
          diffuseColor.rgb *= mix(1.0, k, isLeaf);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.2, 1.08, 0.66), isLeaf * cl * 0.55);
          // Naturtöne: weniger reines Grün
          float gl = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(gl), diffuseColor.rgb, 0.8) * vec3(1.14, 1.0, 0.86), isLeaf);
          diffuseColor.rgb = min(diffuseColor.rgb, vec3(0.92));
        }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.directDiffuse *= vCS;
        #if NUM_DIR_LIGHTS > 0
        {
          // Gegenlicht scheint durch das Laub
          float back = pow(clamp(dot(-normalize(vViewPosition), directionalLights[0].direction) * 0.5 + 0.5, 0.0, 1.0), 3.0);
          reflectedLight.directDiffuse += isLeaf * vCS * diffuseColor.rgb * vec3(1.15, 1.1, 0.5) * directionalLights[0].color * back * 0.16;
        }
        #endif`);
  };
  mat.customProgramCacheKey = () => 'foliage';
  return mat;
}

// Schattenwurf mit Blattumriss
export function foliageDepthMaterial() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uLeaf = { value: leafTexture() }; cloudShadowUniforms(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aLeaf; varying vec3 vLeaf; uniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvLeaf = aLeaf;${SWAY}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uLeaf; varying vec3 vLeaf;')
      .replace('#include <map_fragment>', 'if (vLeaf.x > 0.5 && texture2D(uLeaf, vLeaf.yz).a < 0.4) discard;');
  };
  m.customProgramCacheKey = () => 'foliageDepth';
  return m;
}
