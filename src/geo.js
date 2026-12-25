// 여러 부품을 재질 속성(정점 색 + 거칠기/금속/발광)과 함께 하나로 합치는 도구
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LITE } from './lite.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const C = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
// 표면 무늬 번호: 셰이더가 aPbr.w의 정수부로 구분한다
export const PAT = { plate: 0, mail: 1, cloth: 2, leather: 3, engrave: 4, skin: 5, bone: 6 };
export const mat = (color, rough = 0.8, metal = 0, emis = 0, grunge = 1, pat = 0) => ({ c: new THREE.Color(color), r: rough, m: metal, e: emis, g: Math.min(grunge, 1) * 0.9 + pat });
export const P = {
  iron: mat(0x4a4b50, 0.5, 0.9), darkIron: mat(0x25262b, 0.55, 0.85), rust: mat(0x6b3e25, 0.8, 0.5), steel: mat(0x8d929c, 0.32, 1), gold: mat(0xc08a36, 0.34, 1),
  wood: mat(0x4e321c, 0.8), woodDark: mat(0x2e1d12, 0.85), leather: mat(0x3a2417, 0.7), bone: mat(0xb8a684, 0.65), boneDark: mat(0x7d6c50, 0.75),
  red: mat(0x6e0f10, 0.9), redDark: mat(0x3a0809, 0.9), black: mat(0x0c0b0c, 0.8), cloth: mat(0x2a2530, 0.95), wax: mat(0xc9b488, 0.6), ash: mat(0x2b2826, 0.95),
};

export const box = (w, h, d, r = 0) => (r && !LITE.on ? new RoundedBoxGeometry(w, h, d, 1, r) : new THREE.BoxGeometry(w, h, d));
// 저사양 모드에서는 둥근 면을 적게 나눈다 (4면체 같은 각진 모양은 그대로)
const lo = (n, m) => (LITE.on && n > m ? Math.max(m, Math.round(n * 0.62)) : n);
export const ball = (r, w = 14, h = 10, ...a) => new THREE.SphereGeometry(r, lo(w, 6), lo(h, 4), ...a);
export const cyl = (a, b, h, s = 14, open = false) => new THREE.CylinderGeometry(a, b, h, lo(s, 5), 1, open);
export const cone = (r, h, s = 10) => new THREE.ConeGeometry(r, h, lo(s, 5));
export const DET = { k: 1 }; // 모델 세밀도 배율
const dt = (n, m) => Math.max(m, Math.round(n * DET.k * (LITE.on ? 0.6 : 1)));
export const torus = (r, t, a = 7, b = 20, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, dt(a, LITE.on ? 3 : 4), dt(b, LITE.on ? 6 : 9), arc);
export const lathe = (pts, s = 18) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), lo(s, 6));
// 위(y=0)에서 아래(y=-len)로 내려가는 팔다리용 캡슐
export const limb = (r0, r1, len, s = 11) => {
  const p = []; for (let i = 0; i <= 3; i++) { const a = i / 3 * Math.PI / 2; p.push([Math.max(1e-4, Math.sin(a) * r1), -len - Math.cos(a) * r1 * 0.8]); }
  p.push([(r0 + r1) / 2 * 1.04, -len / 2]);
  for (let i = 0; i <= 3; i++) { const a = i / 3 * Math.PI / 2; p.push([Math.max(1e-4, Math.cos(a) * r0), Math.sin(a) * r0 * 0.8]); }
  return lathe(p, s);
};
export const blade = (pts, th) => { // XY 윤곽을 양날로 돌출
  const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(s, { depth: th * 0.2, bevelEnabled: true, bevelThickness: th * 0.4, bevelSize: 0.018, bevelSegments: 1, curveSegments: 6 });
  g.translate(0, 0, -th * 0.1); return g;
};

// ── 조각 도구 ──
// fn(u,v) 곡면. 법선은 수치 미분으로 구하고 축(중심) 바깥을 향하게 맞춘다
export function surf(fn, nu, nv, c = [0, null, 0], off = 0) {
  nu = dt(nu, 5); nv = dt(nv, 3);
  const pos = [], nor = [], ix = [], a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Vector3(), at = (u, v, t) => t.set(...fn(u, v)); const e = 1e-3; let sg = 0;
  const norm = (u, v) => { const u0 = Math.max(0, u - e), u1 = Math.min(1, u + e), v0 = Math.max(0, v - e), v1 = Math.min(1, v + e); at(u1, v, a).sub(at(u0, v, q)); at(u, v1, b).sub(at(u, v0, q)); return n.crossVectors(a, b); };
  for (const [u, v] of [[0.5, 0.5], [0.3, 0.4], [0.7, 0.6], [0.2, 0.6]]) { norm(u, v); at(u, v, q); sg += Math.sign(n.dot(a.set(c[0] == null ? 0 : q.x - c[0], c[1] == null ? 0 : q.y - c[1], c[2] == null ? 0 : q.z - c[2]))); } sg = sg < 0 ? -1 : 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; norm(u, v); if (n.lengthSq() < 1e-14) norm(u, v < 0.5 ? v + 0.01 : v - 0.01); n.multiplyScalar(sg).normalize(); at(u, v, q); const ed = off && i && j && i < nu && j < nv ? off : 0; pos.push(q.x + n.x * ed, q.y + n.y * ed, q.z + n.z * ed); nor.push(n.x, n.y, n.z); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i, l = k + nu + 1; sg > 0 ? ix.push(k, k + 1, l, k + 1, l + 1, l) : ix.push(k, l, k + 1, k + 1, l, l + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ix); return g;
}
// 몸을 감싸는 판. a=각도 범위(0=정면), y=위/아래, r=반지름 함수, pt=아래쪽 뾰족함, fl=세로 골
export const wrapFn = ({ a, y, r, x = 1, z = 1, pt = 0, fl = 0, fn = 5, o = [0, 0, 0] }) => (u, v) => { const t = a[0] + (a[1] - a[0]) * u, s = u * 2 - 1, R = (typeof r === 'function' ? r(v, s) : r) * (1 + fl * Math.abs(Math.cos(s * fn * 1.57))); return [o[0] + Math.sin(t) * R * x, o[1] + y[0] + (y[1] - y[0]) * v - pt * (1 - Math.abs(s)) * v, o[2] + Math.cos(t) * R * z]; };
// 판의 테두리를 따라 도는 말린 단
export function rim(fn, r, seg = 40, rad = 5) { const p = [], K = 7; for (let i = 0; i < K; i++) p.push(fn(i / K, 0)); for (let i = 0; i < K; i++) p.push(fn(1, i / K)); for (let i = 0; i < K; i++) p.push(fn(1 - i / K, 1)); for (let i = 0; i < K; i++) p.push(fn(0, 1 - i / K)); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q)), true, 'centripetal'), dt(seg, LITE.on ? 14 : 24), r, dt(rad, 4), true); }
// 방향별 반지름으로 빚는 구(머리, 근육)
export const sculpt = (fn, nu = 36, nv = 28, c = [0, 0, 0]) => surf((u, v) => { const a = u * 6.28318 + 3.14159, p = 0.02 + v * 3.1016, s = Math.sin(p), d = [Math.sin(a) * s, Math.cos(p), Math.cos(a) * s], q = fn(...d); return [c[0] + q[0], c[1] + q[1], c[2] + q[2]]; }, nu, nv, c);
export const gs = (x, m, w) => Math.exp(-(((x - m) / w) ** 2));
// 날: 마름모 단면을 +Z로 이어 붙인다. st=[z, 반폭, 반두께, y오프셋]
export function edge(st) { const p = []; const ring = ([z, w, t, y = 0]) => [[0, y + w, z], [t * 0.75, y + w * 0.45, z], [t, y + w * 0.2, z], [t * 0.62, y, z], [t, y - w * 0.2, z], [t * 0.75, y - w * 0.45, z], [0, y - w, z], [-t * 0.75, y - w * 0.45, z], [-t, y - w * 0.2, z], [-t * 0.62, y, z], [-t, y + w * 0.2, z], [-t * 0.75, y + w * 0.45, z]]; const R = st.map(ring), n = 12; for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n, a = R[i][j], b = R[i][k], c = R[i + 1][k], d = R[i + 1][j]; p.push(...a, ...d, ...c, ...a, ...c, ...b); } for (const [r, f] of [[R[0], 0], [R.at(-1), 1]]) for (let j = 1; j < n - 1; j++) f ? p.push(...r[0], ...r[j + 1], ...r[j]) : p.push(...r[0], ...r[j], ...r[j + 1]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; }

export class Builder {
  constructor() { this.parts = []; }
  // o: {p,r,s} 위치/회전/크기, off: 뼈대 월드 위치, bone: 뼈 번호
  add(g, m, o = {}, bone = 0, off = null) {
    g = g.index ? g : (() => { const n = g.attributes.position.count, a = new Uint32Array(n); for (let i = 0; i < n; i++) a[i] = i; g.setIndex(new THREE.BufferAttribute(a, 1)); return g; })();
    const s = o.s ?? 1, sv = Array.isArray(s) ? s : [s, s, s];
    M.compose(new THREE.Vector3(...(o.p ?? [0, 0, 0])), Q.setFromEuler(E.set(...(o.r ?? [0, 0, 0]))), new THREE.Vector3(...sv));
    if (o.m) M.premultiply(o.m);
    g.applyMatrix4(M); if (off) g.translate(off.x, off.y, off.z);
    if (sv[0] * sv[1] * sv[2] < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } }
    const n = g.attributes.position.count, col = new Float32Array(n * 3), pbr = new Float32Array(n * 4);
    C.copy(m.c);
    for (let i = 0; i < n; i++) { col.set([C.r, C.g, C.b], i * 3); pbr.set([m.r, m.m, m.e, m.g], i * 4); }
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.morphAttributes = {};
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aPbr', new THREE.BufferAttribute(pbr, 4));
    g.userData.bone = bone; g.userData.soft = o.soft; g.userData.emis = m.e > 0; g.clearGroups(); this.parts.push(g); return this;
  }
  // 틈새 음영을 정점 색에 굽는다: 3cm 격자로 묶은 표면 조각이 얼마나 가리는지 합산
  occlude(rad = 0.17, k = 1.5) {
    const cell = new Map(), H = (x, y, z) => ((x + 512) * 1024 + y + 512) * 1024 + z + 512, qx = 1 / 0.032;
    for (const g of this.parts) { if (g.userData.emis) continue; const p = g.attributes.position.array, x = g.index.array; for (let i = 0; i < x.length; i += 3) {
      const a = x[i] * 3, b = x[i + 1] * 3, c = x[i + 2] * 3, ax = p[a], ay = p[a + 1], az = p[a + 2], ux = p[b] - ax, uy = p[b + 1] - ay, uz = p[b + 2] - az, vx = p[c] - ax, vy = p[c + 1] - ay, vz = p[c + 2] - az, A = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; if (!(A >= 1e-9)) continue;
      const cx = ax + (ux + vx) / 3, cy = ay + (uy + vy) / 3, cz = az + (uz + vz) / 3, key = H(Math.round(cx * qx), Math.round(cy * qx), Math.round(cz * qx)); let q = cell.get(key); if (!q) cell.set(key, (q = [0, 0, 0, 0])); q[0] += cx * A; q[1] += cy * A; q[2] += cz * A; q[3] += A; } }
    // 반경 크기의 격자에 담아 이웃 27칸만 살핀다
    const G = new Map(), iv = 1 / rad; for (const q of cell.values()) { const x = q[0] / q[3], y = q[1] / q[3], z = q[2] / q[3], key = H(Math.floor(x * iv), Math.floor(y * iv), Math.floor(z * iv)); let l = G.get(key); if (!l) G.set(key, (l = [])); l.push(x, y, z, Math.min(q[3], 0.0016)); }
    const r2 = rad * rad, near = new Map(), around = (x, y, z) => { const key = H(x, y, z); let l = near.get(key); if (!l) { const o = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const q = G.get(H(x + a, y + b, z + c)); if (q) for (const v of q) o.push(v); } near.set(key, (l = Float64Array.from(o))); } return l; };
    for (const g of this.parts) { if (g.userData.emis) continue; const p = g.attributes.position.array, m = g.attributes.normal.array, col = g.attributes.color.array; for (let i = 0; i < p.length; i += 3) { const nx = m[i], ny = m[i + 1], nz = m[i + 2], x = p[i] + nx * 0.012, y = p[i + 1] + ny * 0.012, z = p[i + 2] + nz * 0.012; if (!(x + y + z < 1e6)) continue; const S = around(Math.floor(x * iv), Math.floor(y * iv), Math.floor(z * iv)); let o = 0; for (let j = 0; j < S.length; j += 4) { const dx = S[j] - x, dy = S[j + 1] - y, dz = S[j + 2] - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > r2 || d2 < 1e-6) continue; const d = Math.sqrt(d2), cs = (dx * nx + dy * ny + dz * nz) / d; if (cs > 0.12) o += cs * S[j + 3] / (3.14 * d2 + S[j + 3]) * (1 - d / rad); } const f = 0.24 + 0.76 * Math.exp(-o * k * 1.9); col[i] *= f; col[i + 1] *= f; col[i + 2] *= f; } }
    return this;
  }
  build(skinned = false, joints = null) {
    if (skinned) for (const g of this.parts) {
      const n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
      const B = g.userData.bone, sf = g.userData.soft, y = g.attributes.position; const W = joints?.world, ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
      for (let i = 0; i < n; i++) {
        si[i * 4] = B; sw[i * 4] = 1; if (!sf) continue; const Y = y.getY(i), R = 0.075;
        if (sf === 'skirt') { const t = ss(W[B].y - 0.06, W[B].y - 0.55, Y) * 0.55, l = ss(-0.12, 0.12, y.getX(i)); si.set([B, joints.th[0], joints.th[1], 0], i * 4); sw.set([1 - t, t * (1 - l), t * l, 0], i * 4); continue; } // 치맛자락은 허벅지를 따라간다
        const c = joints.child[B], p = joints.parent[B]; let wc = 0, wp = 0; const up = c >= 0 && W[c].y > W[B].y; if (c >= 0) wc = up ? ss(W[c].y - R, W[c].y + R, Y) : 1 - ss(W[c].y - R, W[c].y + R, Y); if (p >= 0 && sf !== 'end') wp = up ? 1 - ss(W[B].y - R, W[B].y + R, Y) : ss(W[B].y - R, W[B].y + R, Y); if (sf === 'root') wp = 0; const s = 1 - Math.min(1, wc + wp); si.set([B, Math.max(0, c), Math.max(0, p), 0], i * 4); sw.set([s, wc, wp, 0], i * 4);
      }
      g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    }
    const out = mergeGeometries(this.parts); this.parts.forEach((g) => g.dispose()); this.parts = [];
    return out;
  }
}
