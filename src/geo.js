// 여러 부품을 재질 속성(정점 색 + 거칠기/금속/발광)과 함께 하나로 합치는 도구
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const C = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
export const mat = (color, rough = 0.8, metal = 0, emis = 0, grunge = 1) => ({ c: new THREE.Color(color), r: rough, m: metal, e: emis, g: grunge });
export const P = {
  iron: mat(0x4a4b50, 0.5, 0.9), darkIron: mat(0x25262b, 0.55, 0.85), rust: mat(0x6b3e25, 0.8, 0.5), steel: mat(0x8d929c, 0.32, 1), gold: mat(0xc08a36, 0.34, 1),
  wood: mat(0x4e321c, 0.8), woodDark: mat(0x2e1d12, 0.85), leather: mat(0x3a2417, 0.7), bone: mat(0xb8a684, 0.65), boneDark: mat(0x7d6c50, 0.75),
  red: mat(0x6e0f10, 0.9), redDark: mat(0x3a0809, 0.9), black: mat(0x0c0b0c, 0.8), cloth: mat(0x2a2530, 0.95), wax: mat(0xc9b488, 0.6), ash: mat(0x2b2826, 0.95),
};

export const box = (w, h, d, r = 0) => (r ? new RoundedBoxGeometry(w, h, d, 1, r) : new THREE.BoxGeometry(w, h, d));
export const ball = (r, w = 14, h = 10, ...a) => new THREE.SphereGeometry(r, w, h, ...a);
export const cyl = (a, b, h, s = 14, open = false) => new THREE.CylinderGeometry(a, b, h, s, 1, open);
export const cone = (r, h, s = 10) => new THREE.ConeGeometry(r, h, s);
export const torus = (r, t, a = 7, b = 20, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, a, b, arc);
export const lathe = (pts, s = 18) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), s);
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
    g.userData.bone = bone; g.clearGroups(); this.parts.push(g); return this;
  }
  build(skinned = false) {
    if (skinned) for (const g of this.parts) {
      const n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { si[i * 4] = g.userData.bone; sw[i * 4] = 1; }
      g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    }
    const out = mergeGeometries(this.parts); this.parts.forEach((g) => g.dispose()); this.parts = [];
    return out;
  }
}
