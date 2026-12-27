// 지상 지역: 던전과 같은 길 배치를 쓰되 벽 대신 숲, 절벽, 바다, 모래 언덕, 낭떠러지로 둘러싼다
import * as THREE from 'three';
import { Builder, P, PAT, mat, box, ball, cyl, cone, torus, lathe, limb } from './geo.js';
import { G } from './materials.js';
import { LITE } from './lite.js';
import { clamp } from './util.js';
import { Forest, LEAFY, grassField } from './foliage.js';
import { groundMat } from './terrain.js';

const h2 = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b; };
const fbm = (x, z) => vn(x, z) * 0.55 + vn(x * 2.1 + 7, z * 2.1) * 0.3 + vn(x * 4.3, z * 4.3 + 3) * 0.15;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const C = (h) => new THREE.Color(h);

// 열린 칸에서 D미터 떨어진 곳의 높이
const RISE = {
  forest: (D, x, z) => Math.min(3.4, D * 0.42) * (0.55 + 0.9 * fbm(x * 0.09, z * 0.09)),
  mountain: (D, x, z) => Math.min(8.5, D * 2.1) * (0.35 + 1.05 * fbm(x * 0.13, z * 0.13)) + Math.min(9, D * 0.35) * fbm(x * 0.05, z * 0.05),
  sea: (D, x, z) => { const k = fbm(x * 0.045 + 9, z * 0.045); return k > 0.6 ? Math.min(2.4, D * 0.5) * ss(0.6, 0.7, k) - Math.min(2.6, D * 0.42) * (1 - ss(0.6, 0.7, k)) : -Math.min(2.6, D * 0.42); },
  desert: (D, x, z) => Math.min(4.4, D * 0.5) * (0.3 + 1.1 * Math.abs(Math.sin(x * 0.11 + z * 0.06 + fbm(x * 0.05, z * 0.05) * 4))),
  snow: (D, x, z) => Math.min(4, D * 0.5) * (0.45 + 1.0 * fbm(x * 0.08, z * 0.08)),
  sky: (D, x, z) => -Math.min(16, D * D * 1.6 + D * 0.4) * (0.8 + 0.4 * fbm(x * 0.4, z * 0.4)),
};

// ── 식물과 바위 원형 ──
const blob = (r, d = 1, k = 0.22, seed = 0) => { const g = new THREE.IcosahedronGeometry(r, d), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + (vn(x * 2.3 / r + seed + 20, z * 2.3 / r + y * 1.7 / r + 20) - 0.5) * 2 * k; p.setXYZ(i, x * n, y * n * 0.86, z * n); } for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i).normalize(); g.attributes.normal.setXYZ(i, v.x, v.y, v.z); } return g; };
const faceted = (r, d, k, seed) => { const g = blob(r, d, k, seed); g.computeVertexNormals(); return g; };
const leafM = (c) => mat(c, 0.85, 0, 0, 1), bark = mat(0x4b3524, 0.95), rockM = (c) => mat(c, 0.9, 0, 0, 1);
const PROTO = {
  cactus(b, T, s) { const g = mat(0x59704a, 0.85, 0, 0, 0.7); { const h = 40, q = limb(0.3, 0.28, 2.6, h), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.13 * Math.cos(a * 13); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } q.computeVertexNormals(); b.add(q, g, { p: [0, 2.7, 0] }); } for (const [k, y, l] of [[1, 1.5, 0.9], [-1, 1.1, 1.2]]) { b.add(limb(0.17, 0.17, 0.6, 7), g, { p: [k * 0.72, y, 0], r: [0, 0, -k * Math.PI / 2] }); b.add(limb(0.18, 0.17, l, 7), g, { p: [k * 0.74, y + l, 0] }); } b.add(ball(0.12, 6, 5), mat(0xe05a7a, 0.6, 0, 0.15), { p: [0, 3.0, 0] }); },
  shroom(b, T, s) { for (let i = 0; i < 3; i++) { const h = 0.3 + i * 0.16, x = Math.cos(i * 2.1) * 0.2 * i, z = Math.sin(i * 2.1) * 0.2 * i; b.add(cyl(0.05, 0.07, h, 6), mat(0xe0d6c0, 0.8), { p: [x, h / 2, z] }); b.add(new THREE.SphereGeometry(0.2, 9, 5, 0, 6.283, 0, 1.57), mat(0x8a5a38, 0.6), { p: [x, h - 0.03, z] }); } },
  shell(b, T, s) { b.add(cone(0.09, 0.2, 6), mat(0xf0d8c0, 0.4), { p: [0, 0.06, 0], r: [1.4, s, 0] }); b.add(new THREE.OctahedronGeometry(0.1), mat(0xe88a5a, 0.6), { p: [0.4, 0.04, 0.2], s: [1.3, 0.3, 1.3] }); },
  crystal(b, T, s) { for (let i = 0; i < 4; i++) b.add(cone(0.16 - i * 0.02, 1.1 - i * 0.2, 5), mat(T.id === 'sky' ? 0xffdf9a : 0x9fdcff, 0.15, 0.1, 0.35, 0.2), { p: [Math.cos(i * 1.8) * 0.2 * i, 0.4, Math.sin(i * 1.8) * 0.2 * i], r: [Math.sin(i * 1.8) * 0.3, 0, -Math.cos(i * 1.8) * 0.3] }); },
};
// 땅 재질 네 겹(바탕, 길, 바위, 윗면)과 색조
const LOOK = {
  forest: { l: ['litter', 'dirt', 'rock', 'grass'], o: {}, tint: [0xf2f0e0, 0xffffff, 0xe8e6de, 0xd2dcb0], cliff: 0.95, top: (y, d) => (d > 0 ? 0.55 : 0.25) },
  mountain: { l: ['grass', 'dirt', 'rock', 'snow'], o: { rock: 0.2 }, tint: [0xe8e4cc, 0xeae6de, 0xe2e0dc, 0xffffff], cliff: 0.8, top: (y) => ss(4.4, 6.6, y) },
  sea: { l: ['sand', 'sand', 'rock', 'grass'], o: {}, tint: [0xfff6e4, 0xf0e2ca, 0xe8e2d6, 0xeef0d8], cliff: 1.2, top: (y) => ss(0.55, 1.1, y) },
  desert: { l: ['sand', 'dirt', 'rock', 'sand'], o: { rock: 0.22 }, tint: [0xf2c49c, 0xecc4a4, 0xe8b494, 0xf4c8a0], cliff: 1.3, top: () => 0 },
  snow: { l: ['snow', 'snow', 'rock', 'snow'], o: {}, tint: [0xffffff, 0xc8ccd4, 0xd4dae4, 0xffffff], cliff: 1.1, top: () => 0 },
  sky: { l: ['grass', 'dirt', 'rock', 'grass'], o: { rock: 0.2 }, tint: [0xf0f0dc, 0xffffff, 0xf0e8da, 0xf0f0dc], cliff: 0.8, top: () => 0 },
};
// 지역마다 심는 것: [원형, 개수, 열린 칸에서의 거리 최소~최대, 크기 최소~최대, 간격]
const PLANT = {
  forest: [['oak', 330, 1.3, 26, 0.85, 1.6, 2.7], ['birch', 90, 1, 14, 0.8, 1.3, 2], ['rock', 60, 0.8, 10, 0.4, 1.2, 1.5], ['bush', 170, 0.7, 7, 0.7, 1.4, 1]],
  mountain: [['pine', 260, 1.4, 22, 0.6, 1.35, 1.9], ['spire', 34, 2, 12, 0.7, 1.7, 5], ['rock', 130, 0.6, 9, 0.5, 1.7, 1.6], ['bush', 40, 0.6, 3, 0.6, 1, 1.5]],
  sea: [['palm', 150, 0.4, 30, 0.8, 1.25, 2.4], ['rock', 130, 0.8, 22, 0.4, 1.5, 2], ['bush', 60, 0.5, 20, 0.6, 1.1, 1.4]],
  desert: [['cactus', 90, 0.9, 20, 0.7, 1.4, 4], ['rock', 120, 0.7, 20, 0.5, 2, 2.4], ['spire', 22, 4, 20, 0.9, 1.9, 8], ['dead', 26, 1, 14, 0.8, 1.3, 6], ['bush', 80, 0.6, 9, 0.5, 0.9, 1.8]],
  snow: [['pine', 330, 1.2, 26, 0.65, 1.45, 2], ['rock', 90, 0.7, 12, 0.5, 1.4, 2], ['crystal', 60, 0.7, 7, 0.8, 1.9, 3], ['dead', 24, 1, 10, 0.8, 1.2, 5]],
  sky: [['oak', 40, -9, -1.6, 0.5, 0.75, 5], ['crystal', 40, -9, -0.9, 0.7, 1.4, 4], ['rock', 40, 0.2, 1.4, 0.4, 0.8, 2]],
};
const LITTER = { forest: ['shroom', 'pebble'], mountain: ['pebble'], sea: ['shell', 'pebble'], desert: ['pebble'], snow: ['pebble'], sky: ['pebble'] };

// 바위: 여러 겹의 단면으로 깎고 잔결을 더한다. aPbr는 땅 재질의 [길, 바위, 윗면, 젖음]
const ROCKY = new Set(['rock', 'spire', 'pebble']);
function rockGeo(kind, T, seed) {
  const g = new THREE.IcosahedronGeometry(1, kind === 'pebble' ? 1 : LITE.on ? 3 : 5), p = g.attributes.position, n = p.count, cuts = [], rd = (i) => h2(seed * 13.7 + i, i * 3.1 + seed), v = new THREE.Vector3(), tall = kind === 'spire'; for (let i = 0; i < 11; i++) cuts.push([new THREE.Vector3(rd(i) - 0.5, (rd(i + 40) - 0.45) * (tall ? 0.5 : 1), rd(i + 80) - 0.5).normalize(), 0.6 + rd(i + 120) * 0.26]);
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i); for (const [c, d] of cuts) { const e = v.dot(c) - d; if (e > 0) v.addScaledVector(c, -e * 0.93); } const q = fbm(v.x * 3 + v.y * 2 + seed * 9 + 30, v.z * 3 - v.y * 1.6 + 30) - 0.5, l = tall ? 0.05 * Math.sin(v.y * 26 + q * 9) : 0.02 * Math.sin(v.y * 15 + q * 7); v.multiplyScalar(1 + q * 0.3 + l); if (tall) v.set(v.x * 1.25 * (1.15 - v.y * 0.4), v.y * 3.4 + 2, v.z * 1.15 * (1.15 - v.y * 0.4)); else if (kind === 'pebble') v.set(v.x * 0.11, v.y * 0.06 + 0.02, v.z * 0.09); else v.set(v.x * 1.2, v.y * 0.95 + 0.38, v.z); p.setXYZ(i, v.x, v.y, v.z); }
  // 겹친 꼭짓점을 합쳐 매끈한 법선을 만든다
  const map = new Map(), idx = new Uint32Array(n), pos = []; for (let i = 0; i < n; i++) { const k = `${Math.round(p.getX(i) * 4e3)},${Math.round(p.getY(i) * 4e3)},${Math.round(p.getZ(i) * 4e3)}`; if (!map.has(k)) { map.set(k, pos.length / 3); pos.push(p.getX(i), p.getY(i), p.getZ(i)); } idx[i] = map.get(k); } const m = pos.length / 3, o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setIndex(new THREE.BufferAttribute(idx, 1)); o.computeVertexNormals(); const col = new Float32Array(m * 3).fill(1), pb = new Float32Array(m * 4), N = o.attributes.normal, top = { snow: 1, mountain: 0.75, forest: 0.7, sky: 0.8, sea: 0, desert: 0.35 }[T.id]; for (let i = 0; i < m; i++) { pb[i * 4 + 1] = 1; pb[i * 4 + 2] = top * ss(0.45, 0.85, N.getY(i)); } o.setAttribute('color', new THREE.BufferAttribute(col, 3)); o.setAttribute('aPbr', new THREE.BufferAttribute(pb, 4)); return o;
}

// 원형을 복사해 구역별 메시 하나로 합친다
class Scatter {
  constructor(T) { this.T = T; this.protos = {}; this.items = new Map(); }
  proto(k, v) { const id = k + v; if (!this.protos[id]) { if (ROCKY.has(k)) this.protos[id] = rockGeo(k, this.T, v + 1); else { const b = new Builder(); PROTO[k](b, this.T, v); this.protos[id] = b.build(); } } return this.protos[id]; }
  put(k, x, y, z, s, ry, v = 0, tint = 1) { const c = `${Math.floor(x / 34)}|${Math.floor(z / 34)}`; if (!this.items.has(c)) this.items.set(c, []); this.items.get(c).push([this.proto(k, v), x, y, z, s, Math.sin(ry), Math.cos(ry), tint]); }
  *build() {
    for (const l of this.items.values()) {
      let nv = 0, ni = 0; for (const [g] of l) { nv += g.attributes.position.count; ni += g.index.count; } const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), pbr = new Float32Array(nv * 4), ix = new Uint32Array(ni); let v = 0, q = 0;
      for (const [g, x, y, z, s, S, K, tn] of l) { const a = g.attributes, p = a.position.array, n = a.normal.array, c = a.color.array, m = a.position.count, gi = g.index.array; for (let i = 0; i < gi.length; i++) ix[q++] = gi[i] + v; pbr.set(a.aPbr.array, v * 4); for (let i = 0; i < m; i++) { const j = i * 3, o = (v + i) * 3; pos[o] = x + (p[j] * K + p[j + 2] * S) * s; pos[o + 1] = y + p[j + 1] * s; pos[o + 2] = z + (p[j + 2] * K - p[j] * S) * s; nor[o] = n[j] * K + n[j + 2] * S; nor[o + 1] = n[j + 1]; nor[o + 2] = n[j + 2] * K - n[j] * S; const ao = tn * (0.62 + 0.38 * Math.min(1, p[j + 1] / 2.2)); col[o] = c[j] * ao; col[o + 1] = c[j + 1] * ao; col[o + 2] = c[j + 2] * ao; } v += m; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aPbr', new THREE.BufferAttribute(pbr, 4)); g.setIndex(new THREE.BufferAttribute(ix, 1)); yield g;
    }
    for (const k in this.protos) this.protos[k].dispose();
  }
}

const FOGF = 'uniform vec3 uFogC; uniform float uFogD; vec3 fogged(vec3 c,float d){ return mix(c,uFogC,1.-exp(-uFogD*uFogD*d*d)); }';
export function buildOutside(ctx) {
  const { grid, rid, rooms, start, boss, r, theme: T, mats, group, put, col, free, flame, light, N, TILE, solid, interact, spots, bossDoor, brazier, anvilParts, fountainParts, pillarParts, B } = ctx;
  const W = N * TILE, step = LITE.on ? 2 : 1, M = 26, n = Math.round((W + M * 2) / step) + 1, rise = RISE[T.id], sun = new THREE.Vector3(...T.dir).normalize(), few = LITE.on ? 0.55 : 1;
  // 열린 칸까지의 거리. 안쪽이면 음수(가장자리까지의 거리)
  const dist = (x, z) => { const cx = Math.floor(x / TILE), cz = Math.floor(z / TILE), in0 = !solid(cx, cz); let b = 1e9; const R = 6; for (let y = cz - R; y <= cz + R; y++) for (let q = cx - R; q <= cx + R; q++) if (solid(q, y) === in0) { const dx = Math.max(q * TILE - x, 0, x - (q + 1) * TILE), dz = Math.max(y * TILE - z, 0, z - (y + 1) * TILE), d = dx * dx + dz * dz; if (d < b) b = d; } b = b > 1e8 ? 13 : Math.sqrt(b); return in0 ? -b : b; };
  const D = new Float32Array(n * n), H = new Float32Array(n * n), at = (i) => i * step - M;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let d = dist(at(i), at(j)); if (d >= 13) { const ex = Math.max(0, -at(i), at(i) - W), ez = Math.max(0, -at(j), at(j) - W); d = 13 + Math.hypot(ex, ez); } D[j * n + i] = d; H[j * n + i] = d > 0 ? rise(d, at(i), at(j)) : 0; }
  const hAt = (x, z) => { const u = clamp((x + M) / step, 0, n - 1.001), v = clamp((z + M) / step, 0, n - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * n + i; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + n] * (1 - a) + H[k + n + 1] * a) * b; };
  // 땅
  const q = new THREE.Color(), K = Math.ceil((n - 1) / 4);
  const mesh = (g, m, sh = true) => { const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; o.castShadow = sh; o.receiveShadow = true; group.add(o); return o; };
  const LK = LOOK[T.id], LT = LK.tint.map(C), ground = groundMat(LK.l, LK.o), hf = THREE.DataUtils.toHalfFloat, hmap = new Uint16Array(n * n * 4);
  // 길이 드러나는 정도
  const pathAt = (x, z, d) => { if (d >= 0) return 0; const corr = rid[clamp(Math.floor(z / TILE), 0, N - 1) * N + clamp(Math.floor(x / TILE), 0, N - 1)] < 0; return ss(0.1, 1.2, -d) * (corr ? 0.9 : ss(0.46, 0.62, fbm(x * 0.24 + 40, z * 0.24)) * 0.85); };
  for (let cy = 0; cy < 4; cy++) for (let cx = 0; cx < 4; cx++) {
    const i0 = cx * K, j0 = cy * K, i1 = Math.min(n - 1, i0 + K), j1 = Math.min(n - 1, j0 + K), w = i1 - i0 + 1, h = j1 - j0 + 1, pos = [], nor = [], cl = [], pb = [], ix = [];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * n + i, x = at(i), z = at(j), y = H[k], dx = (H[j * n + Math.min(n - 1, i + 1)] - H[j * n + Math.max(0, i - 1)]) / (2 * step), dz = (H[Math.min(n - 1, j + 1) * n + i] - H[Math.max(0, j - 1) * n + i]) / (2 * step), l = 1 / Math.hypot(dx, 1, dz); pos.push(x, y, z); nor.push(-dx * l, l, -dz * l);
      const sl = Math.hypot(dx, dz), rk = ss(LK.cliff, LK.cliff + 0.6, sl), pt = pathAt(x, z, D[k]), top = LK.top(y, D[k]) * (1 - ss(1.4, 2.2, sl)), wet = T.id === 'sea' ? ss(0.12, -0.25, y) * (D[k] > 0 ? 1 : 0) : 0, v = 0.88 + 0.24 * h2(x, z); q.copy(LT[0]).lerp(LT[1], pt).lerp(LT[2], rk).lerp(LT[3], top); cl.push(q.r * v, q.g * v, q.b * v); pb.push(pt, rk, top, wet);
      hmap.set([hf(y), hf(D[k] > 7 || (T.id === 'sky' && D[k] > 0.2) || (T.id === 'sea' && y < 0.03 && D[k] > 0) ? 0 : clamp((1 - pt * 1.25) * (1 - rk * 1.4) * (T.id === 'mountain' ? 1 - top : 1), 0, 1) * (0.35 + 0.9 * ss(0.3, 0.6, fbm(x * 0.13 + 70, z * 0.13)))), 0, 0], k * 4);
    }
    for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; ix.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setAttribute('aPbr', new THREE.Float32BufferAttribute(pb, 4)); g.setIndex(ix); mesh(g, ground, T.id !== 'sky');
  }
  const hm = new THREE.DataTexture(hmap, n, n, THREE.RGBAFormat, THREE.HalfFloatType); hm.minFilter = hm.magFilter = THREE.LinearFilter; hm.needsUpdate = true;
  // 식물
  // 나무 그늘을 풀에 드리운다
  const shade = (x, z, R, off) => { const X = x - sun.x / sun.y * off, Z = z - sun.z / sun.y * off, i0 = Math.max(0, Math.floor((X - R + M) / step)), i1 = Math.min(n - 1, Math.ceil((X + R + M) / step)), j0 = Math.max(0, Math.floor((Z - R + M) / step)), j1 = Math.min(n - 1, Math.ceil((Z + R + M) / step)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(at(i) - X, at(j) - Z) / R, k = (j * n + i) * 4 + 2; if (d < 1) hmap[k] = hf(Math.max(THREE.DataUtils.fromHalfFloat(hmap[k]), 1 - d * d)); } }, F = new Forest(T, group), S = new Scatter(T), RS = new Scatter(T), sow = (k, ...a) => (LEAFY.has(k) ? F : ROCKY.has(k) ? RS : S).put(k, ...a), taken = [], cell = new Map(), key = (x, z) => `${Math.floor(x / 5)}|${Math.floor(z / 5)}`;
  const clear = (x, z, d) => { const a = Math.floor(x / 5), b = Math.floor(z / 5); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const o of cell.get(`${a + i}|${b + j}`) ?? []) if ((o[0] - x) ** 2 + (o[1] - z) ** 2 < Math.max(d, o[2]) ** 2) return false; return true; };
  for (const [k, cnt, d0, d1, s0, s1, gap] of PLANT[T.id]) { let left = Math.round(cnt * few); for (let t = 0; t < cnt * 14 && left > 0; t++) { const x = r.range(-M + 2, W + M - 2), z = r.range(-M + 2, W + M - 2), d = dist(x, z), e = Math.hypot(Math.max(0, -x, x - W), Math.max(0, -z, z - W)), dd = d >= 13 ? 13 + e : d; if (dd < d0 || dd > d1) continue; const y = hAt(x, z); if (T.id === 'sea' && k !== 'rock' && (dd < 0 ? false : y < 0.12)) continue; if (d < 0 && !free(x, z, 1.2)) continue; const s = r.range(s0, s1); if (!clear(x, z, gap)) continue; if (d < 0) { if (rid[Math.floor(z / TILE) * N + Math.floor(x / TILE)] < 0) continue; const o = rooms[rid[Math.floor(z / TILE) * N + Math.floor(x / TILE)]]; if (o.type === 'boss' || Math.hypot(x - o.wx, z - o.wz) < 4) continue; col(x, z, k === 'oak' ? 0.4 : 0.55, k === 'oak'); } sow(k, x, Math.min(y, hAt(x + 0.7, z), hAt(x - 0.7, z), hAt(x, z + 0.7), hAt(x, z - 0.7)) - 0.08, z, s, r() * 6.28, Math.floor(r() * 3), r.range(0.82, 1.15)); const kk = key(x, z); if (!cell.has(kk)) cell.set(kk, []); cell.get(kk).push([x, z, gap]); left--; if (LEAFY.has(k) && k !== 'dead') shade(x, z, s * (k === 'bush' ? 0.8 : k === 'pine' ? 1.5 : 2.3), k === 'bush' ? 0.4 : 3 * s); } }

  // 방 가장자리 빈자리와 보스 입구
  for (const o of rooms) for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) for (const [dx, dy, ry] of [[0, -1, 0], [0, 1, Math.PI], [-1, 0, Math.PI / 2], [1, 0, -Math.PI / 2]]) { if (!solid(x + dx, y + dy)) { if (o.type === 'boss' && (x + dx < o.x || x + dx >= o.x + o.w || y + dy < o.y || y + dy >= o.y + o.h)) bossDoor.push({ x: (x + dx + 0.5) * TILE, z: (y + dy + 0.5) * TILE, horiz: dy !== 0, dx, dy }); continue; } spots.push({ x: (x + 0.5) * TILE + dx * 0.1, z: (y + 0.5) * TILE + dy * 0.1, ry, room: o }); }
  const w1 = mat(T.id === 'snow' ? 0xd6e2ee : T.id === 'desert' ? 0xe0b684 : 0xe2ded4), ruin = (x, z, h) => { put('stone', x, 0, z, r() * 3, pillarParts(h).map(([g, m, o]) => [g, w1, o])); col(x, z, 0.72, h > 2.4); };
  for (const o of rooms) {
    const cx = o.wx - (o.w % 2 ? 0 : 1), cz = o.wz - (o.h % 2 ? 0 : 1), w = o.w * TILE, h = o.h * TILE, bo = o.type === 'boss';
    if (bo) {
      for (const [a, b] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3], [-0.3, 0], [0.3, 0]]) ruin(cx + a * w, cz + b * h, r.range(1.8, 4.6));
      put('prop', cx, 0, cz, 0, [[torus(5, 0.05, 4, 64), mat(T.torch, 0.6, 0, 0.4), { p: [0, 0, 0], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.5] }]]);
      for (const [a, b] of [[-1, 1], [1, 1]]) brazier(cx + a * w * 0.42, cz + b * h * 0.42);
      // 봉화대: 군주를 쓰러뜨리면 불이 켜진다
      const bx = cx, bz = cz - h / 2 + 2.1; put('stone', bx, 0, bz, 0, [[lathe([[1.75, 0], [1.75, 0.5], [1.45, 0.7], [1.2, 3.4], [1.05, 5.4], [1.5, 5.8], [1.6, 6.3], [1.25, 6.35], [0.02, 6.2]], 14), w1], [box(0.9, 1.7, 0.4), mat(0x3a3430), { p: [0, 0.85, 1.5] }], ...[0, 1, 2, 3, 4, 5].map((i) => [box(0.34, 0.55, 0.34), w1, { p: [Math.cos(i * 1.047) * 1.4, 6.55, Math.sin(i * 1.047) * 1.4] }])]); col(bx, bz, 1.75, true); ctx.beacon = { x: bx, y: 6.5, z: bz };
    } else if (o.type === 'start') { put('prop', o.wx - 3.4, 0, o.wz, 0.4, anvilParts()); col(o.wx - 3.4, o.wz, 0.6); brazier(o.wx + 3.4, o.wz - 0.6); } else if (o.type === 'shrine') {
      put('stone', cx, 0, cz, 0, fountainParts()); put('prop', cx, 0, cz, 0, [[cyl(1.12, 1.12, 0.04, 28), mat(0x2f9f86, 0.12, 0, 0.5, 0.4), { p: [0, 0.62, 0] }], [cyl(0.36, 0.36, 0.03, 18), mat(0x49d9b4, 0.1, 0, 0.8, 0.3), { p: [0, 1.5, 0] }]]); col(cx, cz, 1.4); light(cx, cz, new THREE.Color(0x3fe0b4), 0.6, 8, 0.4); interact.push({ type: 'fountain', x: cx, z: cz, r: 2.5, label: '치유의 샘물 마시기' });
    } else if (o.type === 'treasure') { interact.push({ type: 'chest', rare: true, x: cx, z: cz, ry: 0, r: 1.9, label: '보물 상자 열기' }); col(cx, cz, 0.6); put('stone', cx, 0, cz, 0, [[box(3, 0.16, 2.4), w1, { p: [0, 0.02, 0] }]]); for (const s of [-1, 1]) ruin(cx + s * 3, cz - 2, 2.2); } else {
      brazier(cx, cz); for (const [a, b] of [[-0.27, -0.25], [0.27, 0.25]]) if (r() < 0.75) { const x = cx + a * w, z = cz + b * h; if (!free(x, z, 1)) continue; if (r() < 0.5) ruin(x, z, r.range(1.1, 3.4)); else { RS.put('rock', x, 0, z, 1.05, r() * 6, Math.floor(r() * 3)); col(x, z, 0.95); } }
      // 통나무 의자와 상자
      for (const a of [r() * 6, r() * 6 + 2]) { const x = cx + Math.sin(a) * 2.1, z = cz + Math.cos(a) * 2.1; sow('log', x, 0, z, 1, a, Math.floor(r() * 3), 1); }
    }
    if (['combat', 'shrine'].includes(o.type) && r() < 0.6) { const s = r.pick(spots.filter((v) => v.room === o)); if (s && free(s.x, s.z, 0.9)) { interact.push({ type: 'chest', x: s.x, z: s.z, ry: s.ry, r: 1.8, label: '상자 열기' }); col(s.x, s.z, 0.55); } }
    const L = LITTER[T.id]; if (L.length) for (let i = 0; i < (bo ? 26 : 13); i++) { const x = r.range(o.x * TILE + 0.8, (o.x + o.w) * TILE - 0.8), z = r.range(o.y * TILE + 0.8, (o.y + o.h) * TILE - 0.8); sow(r.pick(L), x, 0, z, r.range(0.7, 1.4), r() * 6, Math.floor(r() * 4)); }
  }
  for (const g of S.build()) mesh(g, mats.prop); const rockM2 = groundMat(LK.l, { ...LK.o, tint: LK.tint[2] }); for (const g of RS.build()) mesh(g, rockM2);

  const farM = groundMat([LK.l[3], LK.l[1], 'rock', T.id === 'sea' ? 'grass' : LK.l[3]], { scale: 0.09, rock: 0.045, bump: 1.6 }); backdrop(T, r, W, mesh, mats, ctx, farM, F); for (const _ of F.build()); const U = { uTime: G.uTime, uGrunge: G.uGrunge, uFogC: G.uFogC, uFogD: G.uFogD, uSun: { value: sun }, uSunC: { value: C(T.sunC).multiplyScalar(T.si) }, uSky: { value: C(T.sky) }, uHor: { value: C(T.hor) } }, add = (g, o, order) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, ...o.u }, vertexShader: o.v, fragmentShader: o.f, ...o.o })); m.frustumCulled = false; m.renderOrder = order ?? 0; group.add(m); return m; };
  // 하늘
  add(new THREE.SphereGeometry(250, 32, 20), { u: { uSt: { value: T.stars }, uCl: { value: T.cloud }, uAu: { value: T.id === 'snow' && T.stars > 0.5 ? 1 : 0 } }, o: { side: THREE.BackSide, depthWrite: false }, v: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); gl_Position=p; }',
    f: `varying vec3 d; uniform vec3 uSun,uSunC,uSky,uHor; uniform float uTime,uSt,uCl,uAu; uniform sampler2D uGrunge; float hh(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 c=mix(uHor,uSky,pow(smoothstep(0.,.75,y),.55)); float s=max(dot(v,uSun),0.); vec3 sc=uSunC/max(uSunC.r,.01); c+=sc*(pow(s,6.)*.18+pow(s,90.)*.5)*(1.-uSt*.6); c+=sc*smoothstep(.9992,.9997,s)*(uSt>.5?2.5:14.);
        if(uSt>.05){ vec2 q=vec2(atan(v.x,v.z)*70.,v.y*95.); vec2 g=floor(q); float r=hh(g); vec2 o=fract(q)-.5-(vec2(hh(g+3.),hh(g+9.))-.5)*.6; c+=vec3(.8,.9,1.2)*step(.93,r)*smoothstep(.16,.02,length(o))*(.5+.5*sin(uTime*2.+r*90.))*1.5*uSt*smoothstep(.03,.25,y); }
        if(uAu>.5){ float a=v.x/(y+.25),b=v.z/(y+.25); float n=texture2D(uGrunge,vec2(a*.11+uTime*.004,b*.03)).r; float w=exp(-pow((b+.8+sin(a*1.3+uTime*.1)*.35+n*1.2)*1.6,2.)); c+=mix(vec3(.05,.8,.45),vec3(.35,.2,.8),smoothstep(.2,.7,y))*w*.75*smoothstep(.08,.3,y)*(.6+.8*texture2D(uGrunge,vec2(a*.8,uTime*.02)).g); }
        vec2 p=v.xz/(y+.12); float n=texture2D(uGrunge,p*.045+uTime*.0011).r*.6+texture2D(uGrunge,p*.13-uTime*.0017).g*.28+texture2D(uGrunge,p*.021).r*.3; 
        // 해를 향한 쪽이 밝고 속이 어두운 뭉게구름
        float k=smoothstep(.70-uCl*.16,.86-uCl*.12,n)*smoothstep(.02,.22,y); ${LITE.on ? 'float lt=clamp(1.5-n*.95,0.,1.);' : 'vec2 q2=p+uSun.xz*.35; float n2=texture2D(uGrunge,q2*.045+uTime*.0011).r*.6+texture2D(uGrunge,q2*.13-uTime*.0017).g*.28+texture2D(uGrunge,q2*.021).r*.3; float lt=clamp(.62+(n-n2)*2.6-(n-.75)*.9,0.,1.);'} vec3 lit=mix(mix(uHor,vec3(dot(uHor,vec3(.33))),.6)*.62,mix(sc,vec3(1.),.4)*(uSt>.5?.14:1.02),lt); c=mix(c,lit+sc*pow(s,8.)*.35,k*(uSt>.5?.6:.94));
        gl_FragColor=vec4(c,1.); }` }, -10);
  // 풀
  const gk = { forest: [0.62, 1], mountain: [0.5, 0.9], sky: [0.55, 1], desert: [0.55, 0.045], sea: [0.6, 0.16] }[T.id]; if (gk) group.add(grassField(T, hm, U, M, n * step, gk[0], gk[1]));
  // 물 또는 구름 바다
  if (T.id === 'sea') {
    const pos = [], dep = [], ix = [], s2 = 2, m = Math.round((W + M * 2) / s2) + 1; for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const x = i * s2 - M, z = j * s2 - M; pos.push(x, 0, z); dep.push(-0.3 - hAt(x, z)); } for (let j = 0; j < m - 1; j++) for (let i = 0; i < m - 1; i++) { const a = j * m + i; ix.push(a, a + m, a + 1, a + 1, a + m, a + m + 1); }
    const R = 330, a = -M, b = W + M; for (const [x0, z0, x1, z1] of [[a - R, a - R, b + R, a], [a - R, b, b + R, b + R], [a - R, a, a, b], [b, a, b + R, b]]) { const k = pos.length / 3; pos.push(x0, 0, z0, x1, 0, z0, x0, 0, z1, x1, 0, z1); dep.push(2.4, 2.4, 2.4, 2.4); ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(dep, 1)); g.setIndex(ix);
    add(g, { o: { transparent: true, depthWrite: false }, v: 'attribute float aD; varying vec3 w; varying float dp; uniform float uTime; void main(){ w=position; dp=aD; w.y=-.3+(sin(uTime*1.1+w.x*.5)+sin(uTime*.8+w.z*.43))*.035; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
      f: `varying vec3 w; varying float dp; uniform float uTime; uniform vec3 uSun,uSunC,uSky,uHor; uniform sampler2D uGrunge; ${FOGF}
        void main(){ float dist=length(cameraPosition-w); vec2 p=w.xz; float a=texture2D(uGrunge,p*.07+uTime*.012).r,b=texture2D(uGrunge,p*.051-uTime*.009+.4).r,e=.02; float ax=texture2D(uGrunge,p*.07+uTime*.012+vec2(e,0.)).r+texture2D(uGrunge,p*.051-uTime*.009+.4+vec2(e,0.)).r-a-b,az=texture2D(uGrunge,p*.07+uTime*.012+vec2(0.,e)).r+texture2D(uGrunge,p*.051-uTime*.009+.4+vec2(0.,e)).r-a-b;
        float f=1./(1.+dist*.02); vec3 n=normalize(vec3(-ax*1.6*f,1.,-az*1.6*f)),v=normalize(cameraPosition-w); float fr=.04+.96*pow(1.-max(dot(n,v),0.),4.); float lum=dot(uSunC,vec3(.33))*.25+.12; float dd=clamp(dp+(a+b-1.)*.25,0.,3.);
        vec3 c=mix(vec3(.16,.62,.60),vec3(.01,.13,.27),smoothstep(0.,2.1,dd))*lum; vec3 rf=reflect(-v,n); c=mix(c,mix(uHor,uSky,smoothstep(0.,.6,rf.y))*.9,min(fr,.8)); c+=uSunC*pow(max(dot(rf,uSun),0.),240.)*1.3; float wv=.5+.5*sin(uTime*1.3-dp*9.+a*5.); float fo=smoothstep(.34,.08,dp+(b-.5)*.3)*(.45+.55*wv)+smoothstep(.62,.8,a*b*1.9)*.10; c=mix(c,vec3(.95,1.,1.)*lum*1.35,clamp(fo,0.,.9)); gl_FragColor=vec4(fogged(c,dist),mix(.55,.97,smoothstep(0.,1.1,dd)+fo)); }` }, 2);
  } else if (T.id === 'sky') add(new THREE.PlaneGeometry(700, 700, 40, 40).rotateX(-Math.PI / 2).translate(50, -13, 50), { v: 'varying vec3 w; uniform float uTime; uniform sampler2D uGrunge; void main(){ w=position; w.y+=(texture2D(uGrunge,w.xz*.0042+uTime*.0008).r-.5)*13.; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }', f: `varying vec3 w; uniform float uTime; uniform vec3 uSunC,uHor,uSky,uSun; uniform sampler2D uGrunge; ${FOGF} void main(){ float a=texture2D(uGrunge,w.xz*.011+uTime*.0016).r*.6+texture2D(uGrunge,w.xz*.037-uTime*.002).g*.4; float b=texture2D(uGrunge,(w.xz+uSun.xz*9.)*.011+uTime*.0016).r*.6+texture2D(uGrunge,w.xz*.037-uTime*.002).g*.4; float l=clamp(.62+(a-b)*2.4,.15,1.15); vec3 c=mix(mix(uSky,uHor,.6)*.62,uSunC*.27,l); gl_FragColor=vec4(fogged(c,length(cameraPosition-w)*.6),1.); }` });
  // 날씨: 카메라를 따라다니는 상자 안에서 떨어진다
  const wx = { forest: [140, 0xc9d86a, 0.07, 0.5, 1.2], mountain: [90, 0xf4f6f8, 0.05, 0.6, 3.2], sea: [0], desert: [260, 0xf0c080, 0.045, 0.12, 6], snow: [900, 0xf4f8ff, 0.055, 1.1, 1], sky: [150, 0xfff0c0, 0.05, -0.25, 0.7] }[T.id];
  if (wx[0]) { const cnt = Math.round(wx[0] * (LITE.on ? 0.5 : 1)), a = new Float32Array(cnt * 3); for (let i = 0; i < cnt * 3; i++) a[i] = Math.random(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uH: ctx.uH, c: { value: C(wx[1]).multiplyScalar(0.25 + T.si * 0.2) }, k: { value: new THREE.Vector3(wx[2], wx[3], wx[4]) } }, vertexShader: 'uniform float uTime,uH; uniform vec3 k; varying float a; void main(){ vec3 b=vec3(26.,12.,26.); vec3 p=position*b+vec3(uTime*k.z,-uTime*k.y*(1.+position.x),uTime*k.z*.3)+vec3(sin(uTime+position.y*30.),0.,cos(uTime*.8+position.x*30.))*.5; p=mod(p-cameraPosition,b)-b*.5+cameraPosition; vec4 m=viewMatrix*vec4(p,1.); a=smoothstep(13.,8.,-m.z)*smoothstep(.4,1.6,-m.z)*smoothstep(0.,.3,p.y); gl_PointSize=k.x*uH/max(.5,-m.z); gl_Position=projectionMatrix*m; }', fragmentShader: 'varying float a; uniform vec3 c; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(c,a*.85*smoothstep(.5,.25,d)); }' })); m.frustumCulled = false; m.renderOrder = 3; group.add(m); }
  // 새 떼
  if (T.id !== 'snow') { const cnt = 14, g = new THREE.InstancedBufferGeometry(), a = new Float32Array(cnt * 4); for (let i = 0; i < cnt; i++) a.set([Math.random(), Math.random(), Math.random(), i], i * 4); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.35, 0, 0, 0.35, -1.1, 0, -0.1, 0, 0, -0.35, 1.1, 0, -0.1, 0, 0, 0.35], 3)); g.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = cnt; add(g, { u: { c: { value: C(T.id === 'sea' ? 0xf0f2f2 : 0x23262b) } }, o: { side: THREE.DoubleSide }, v: 'attribute vec4 aP; uniform float uTime; varying float d; void main(){ float t=uTime*(.07+.03*aP.x)+aP.y*6.28+floor(aP.w/5.)*2.; float R=26.+aP.x*22.; vec3 o=vec3(50.+cos(t)*R,15.+aP.z*8.,50.+sin(t)*R); vec3 p=position; p.y+=abs(p.x)*sin(uTime*7.+aP.y*9.)*.55; float s=sin(-t),k=cos(-t); p=vec3(p.x*k+p.z*s,p.y,p.z*k-p.x*s)*.7; vec4 m=viewMatrix*vec4(o+p,1.); d=-m.z; gl_Position=projectionMatrix*m; }', f: `varying float d; uniform vec3 c; ${FOGF} void main(){ gl_FragColor=vec4(fogged(c*.6,d),1.); }` }); }
  return { hAt, sunDir: sun, tick: (cam) => F.tick(cam), free() { hm.dispose(); for (const m of [ground, rockM2, farM, ...Object.values(F.mats)]) m.dispose(); } };
}

// 먼 풍경과 지역의 상징물
function backdrop(T, r, W, mesh, mats, ctx, farM, F) {
  const c0 = W / 2, id = T.id, ring = (r0, r1, amp, base, pow, cl, cap, capY, seed) => { const A = LITE.on ? 128 : 300, R = LITE.on ? 12 : 26, pos = [], cols = [], pb = [], ix = [], q = new THREE.Color(); for (let j = 0; j <= R; j++) for (let i = 0; i <= A; i++) { const a = (i % A) / A * 6.28318, t = j / R, d = r0 + (r1 - r0) * t, x = Math.cos(a), z = Math.sin(a), f = Math.abs(fbm(x * 3.1 + seed, z * 3.1 + seed) * 2 - 1), g = 1 - f, u = fbm(x * 9 + t * 3 + seed, z * 9 + t * 2) * 0.72 + (1 - Math.abs(fbm(x * 21 + t * 9 + seed, z * 21 + t * 7) * 2 - 1)) * 0.28, y = base + amp * Math.pow(Math.max(0, g * 0.75 + u * 0.4 - 0.18), pow) * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62) ** 1.2; pos.push(c0 + x * d, y, c0 + z * d); q.copy(C(cl)).multiplyScalar(0.8 + u * 0.4); cols.push(q.r, q.g, q.b); pb.push(0, 0, cap ? ss(capY - amp * 0.06, capY + amp * 0.1, y + (u - 0.5) * amp * 0.4) : 0, 0); } for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i; ix.push(a, a + 1, a + A + 1, a + 1, a + A + 2, a + A + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.setAttribute('aPbr', new THREE.Float32BufferAttribute(pb, 4)); g.setIndex(ix); g.computeVertexNormals(); { const N = g.attributes.normal, b = g.attributes.aPbr; for (let i = 0; i < N.count; i++) b.setY(i, ss(steep, steep - 0.28, N.getY(i))); } mesh(g, farM, false); }, steep = { forest: 0.8, mountain: 0.86, sea: 0.8, desert: 0.72, snow: 0.72 }[T.id];
  if (id === 'forest') { ring(76, 150, 30, -1, 1.3, 0xb8c49a, 0, 0, 3); ring(130, 235, 85, -4, 1.5, 0xc8ccc4, 1, 52, 8); } else if (id === 'mountain') { ring(74, 150, 66, -2, 1.4, 0xe6e4de, 1, 26, 5); ring(125, 240, 150, -6, 1.6, 0xe0e2e6, 1, 48, 17); } else if (id === 'desert') { ring(74, 170, 22, -1, 1.2, 0xf0b888, 0, 0, 4); ring(150, 240, 62, -4, 2.2, 0xd89470, 0, 0, 11); } else if (id === 'snow') { ring(74, 150, 40, -1, 1.3, 0xffffff, 1, 4, 6); ring(130, 240, 118, -4, 1.6, 0xe0e8f2, 1, 24, 14); } else if (id === 'sea') ring(170, 235, 60, -16, 2.6, 0xd0d8c0, 1, 4, 21);
  const b = new Builder(), at = (a, d, y = 0) => [c0 + Math.cos(a) * d, y, c0 + Math.sin(a) * d], a0 = Math.atan2(ctx.boss.wz - ctx.start.wz, ctx.boss.wx - ctx.start.wx), stone = mat(0xd8d2c4, 0.9), sw = (g, m, o, base, s = 1) => { const mt = new THREE.Matrix4().makeScale(s, s, s).setPosition(...base); b.add(g, m, { ...o, m: mt }); };
  if (id === 'forest') { const p = at(a0 + 0.25, 108, 6); F.put('oak', p[0], p[1] - 8, p[2], 11, 0, 1, 1); for (let i = 0; i < 5; i++) F.put('oak', p[0] + Math.cos(i * 1.3) * 26, p[1] - 6, p[2] + Math.sin(i * 1.3) * 26, 3.4, i, i, 1); } // 세계수
  if (id === 'mountain') { const p = at(a0 + 0.2, 112, 32); sw(faceted(20, 2, 0.5, 4), rockM(0x6d6a62), { p: [0, -14, 0], s: [1.2, 1.5, 1.2] }, p); for (const [x, z, h, w] of [[0, 0, 22, 4], [7, 3, 15, 2.6], [-7, 2, 17, 2.8], [3, -6, 13, 2.4], [-3, 7, 12, 2.4]]) { sw(cyl(w * 0.9, w, h, 10), stone, { p: [x, h / 2, z] }, p); sw(cone(w * 1.25, w * 2.4, 10), mat(0x3f5f8c, 0.7), { p: [x, h + w * 1.2, z] }, p); } sw(box(15, 9, 8), stone, { p: [0, 4.5, 3] }, p); } // 산성
  if (id === 'sea') { const p = at(a0 + 0.35, 98, -1); sw(faceted(11, 2, 0.5, 2), rockM(0x857c6c), { s: [1.3, 0.5, 1.2] }, p); sw(cyl(2.1, 3.3, 24, 14), mat(0xf0ebe0, 0.8), { p: [0, 15, 0] }, p); for (const y of [9, 17]) sw(cyl(2.9 - y * 0.03, 3.05 - y * 0.03, 3.4, 14), mat(0xb8382a, 0.7), { p: [0, y, 0] }, p); sw(cyl(2.9, 2.9, 0.6, 14), mat(0x3a3a40, 0.6), { p: [0, 27.3, 0] }, p); sw(cyl(1.5, 1.5, 2.6, 10), mat(0xffd890, 0.3, 0, 2.2, 0.1), { p: [0, 28.8, 0] }, p); sw(cone(2.3, 2.2, 14), mat(0xb8382a, 0.7), { p: [0, 31.2, 0] }, p); // 등대
    for (const [a, d, s] of [[a0 - 0.5, 88, 1], [a0 + 2.6, 120, 1.3]]) { const q = at(a, d, -0.6), wd = mat(0x6a4a2e, 0.85), sl = mat(0xf2ead8, 0.9); sw(new THREE.SphereGeometry(4, 12, 8, 0, 6.283, 1.57, 1.57), wd, { s: [2.1, 0.8, 0.75], p: [0, 2.3, 0] }, q, s); sw(box(15, 0.4, 5), wd, { p: [0, 2.4, 0] }, q, s); for (const x of [-4, 1, 5.5]) { sw(cyl(0.18, 0.24, 14, 6), wd, { p: [x, 9, 0] }, q, s); sw(new THREE.SphereGeometry(3.6, 8, 6, 0, 3.14), sl, { p: [x, 9.5, 0], s: [0.5, 1.35, 1], r: [0, Math.PI / 2, 0] }, q, s); } } } // 돛단배
  if (id === 'desert') { for (const [a, d, s] of [[a0 + 0.3, 105, 34], [a0 + 0.62, 128, 26], [a0 + 0.02, 140, 22]]) sw(new THREE.ConeGeometry(s, s * 1.15, 4), mat(0xd9a868, 0.9), { p: [0, s * 0.5, 0], r: [0, 0.6 + a, 0] }, at(a, d, 0)); const p = at(a0 - 0.7, 84, 2); for (let i = 0; i < 4; i++) sw(cyl(1.3, 1.5, 15 - i * 2.6, 10), mat(0xd0a070, 0.9), { p: [i * 6, 6, i], r: [0.03 * i, 0, 0.04 * i] }, p); } // 피라미드
  if (id === 'snow') { const p = at(a0 + 0.25, 104, 8), ice = mat(0x9fd4f6, 0.12, 0.15, 0.22, 0.2); for (let i = 0; i < 13; i++) { const a = i * 2.4, d = i * 1.5, h = 40 - i * 2.2; sw(cone(3.4 - i * 0.12, h, 5), ice, { p: [Math.cos(a) * d, h / 2 - 3, Math.sin(a) * d], r: [Math.sin(a) * d * 0.012, a, -Math.cos(a) * d * 0.012] }, p); } } // 얼음 궁전
  if (id === 'sky') { const isle = (p, s, big) => { sw(faceted(8, 2, 0.45, s * 3), rockM(0x877b6b), { s: [1.1, 1.35, 1.1], p: [0, -9, 0] }, p, s); sw(blob(8.6, 2, 0.12, s), leafM(0x7fa048), { s: [1.12, 0.2, 1.12] }, p, s); if (big) { for (let i = 0; i < 10; i++) sw(cyl(0.55, 0.6, 9, 8), stone, { p: [Math.cos(i * 0.628) * 5, 5.5, Math.sin(i * 0.628) * 5] }, p, s); sw(cyl(6.2, 6.2, 0.9, 20), stone, { p: [0, 10.4, 0] }, p, s); sw(new THREE.SphereGeometry(5.4, 18, 8, 0, 6.283, 0, 1.57), mat(0xe0ac48, 0.35, 0.8), { p: [0, 10.7, 0] }, p, s); } for (let i = 0; i < (big ? 6 : 4); i++) F.put('oak', p[0] + Math.cos(i * 1.7) * 6 * s, p[1] + 1.1 * s, p[2] + Math.sin(i * 1.7) * 6 * s, s * 0.95, i, i, 1); }; isle(at(a0 + 0.2, 100, 22), 2.1, true); for (let i = 0; i < 9; i++) isle(at(a0 + 0.9 + i * 0.62, 86 + (i % 3) * 26, 4 + (i * 7) % 30), 0.7 + (i % 3) * 0.4, false); }
  if (b.parts.length) mesh(b.build(), mats.prop, false);
}
