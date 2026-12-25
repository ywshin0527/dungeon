// 추가 몬스터 모델: 거미(전용 8다리 골격), 바위 골렘, 망령
import * as THREE from 'three';
import { DET, Builder, PAT, mat, ball, cone, torus, limb, surf, wrapFn, rim, sculpt, gs, edge } from './geo.js';
import { skeletonDef } from './rig.js';
import { make } from './models.js';
import { makeMat } from './materials.js';
import { clamp, damp, smooth } from './util.js';

const HP = Math.PI / 2, V3 = (a) => new THREE.Vector3(...a), UP = new THREE.Vector3(0, 1, 0);
const tube = (pts, r, n = 16, s = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V3)), n, r, s);
// a에서 b로 이어지는 마디
const stick = (a, b, r0, r1, s = 9) => { const d = b.clone().sub(a), g = limb(r0, r1, d.length(), s); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize())); g.translate(a.x, a.y, a.z); return g; };

// ── 거미 ──
const HY = 0.5, LEGS = Array.from({ length: 8 }, (_, i) => { const k = i < 4 ? -1 : 1, j = i % 4, a = [0.55, 1.2, 1.9, 2.6][j], dir = new THREE.Vector3(k * Math.sin(a), 0, Math.cos(a)), hip = new THREE.Vector3(k * 0.12, HY, 0.13 - j * 0.085), L = [1.1, 0.92, 0.92, 1.12][j]; return { k, j, dir, hip, knee: hip.clone().addScaledVector(dir, 0.33 * L).add(new THREE.Vector3(0, 0.3, 0)), foot: hip.clone().addScaledVector(dir, 0.82 * L).setY(0.015), axis: UP.clone().cross(dir) }; });
let spiderGeo, scorpGeo;
function buildSpider(sc = false) {
  DET.k = 0.8; const b = new Builder(), S = mat(sc ? 0x6e3f1c : 0x3a2f35, 0.42, 0.05, 0, 1, PAT.skin), S2 = mat(sc ? 0x33190c : 0x1c161a, 0.38, 0.1, 0, 1, PAT.skin), hair = mat(0x5a4a48, 0.9), gl = mat(0x9dff3a, 0.4, 0, 3, 0), eye = mat(0xff3a2a, 0.3, 0, 6, 0), ch = mat(0x0d090a, 0.2);
  b.add(sculpt((x, y, z) => [x * 0.16 * (1 + 0.12 * gs(z, 0.3, 0.4)), y * 0.115, z * 0.2], 26, 18, [0, HY, 0.03]), S); b.add(sculpt((x, y, z) => { const r = 0.115 * (1 - 0.12 * gs(x, 0, 0.12) * Math.max(0, y)); return [x * r, y * r * 0.85, z * r * 1.05]; }, 22, 16, [0, HY - 0.005, 0.22]), S);
  for (const [x, y, z, r] of [[0.03, 0.045, 0.315, 0.021], [0.074, 0.05, 0.28, 0.015], [0.058, 0.083, 0.255, 0.012], [0.095, 0.02, 0.27, 0.01]]) for (const k of [-1, 1]) b.add(ball(r, 10, 8), eye, { p: [k * x, HY + y, z] });
  for (const k of [-1, 1]) { b.add(limb(0.034, 0.024, 0.075, 9), S2, { p: [k * 0.042, HY - 0.035, 0.3], r: [-0.45, 0, 0] }, 18); b.add(edge([[0, 0.014, 0.012], [0.06, 0.011, 0.009, -0.008], [0.12, 0.001, 0.001, -0.028]]), ch, { p: [k * 0.042, HY - 0.105, 0.33], r: [1.35, 0, 0] }, 18); b.add(tube([[k * 0.08, HY - 0.02, 0.27], [k * 0.12, HY - 0.05, 0.37], [k * 0.08, HY - 0.13, 0.42]], 0.014, 10), S, {}, 18); }
  if (sc) { // 전갈: 마디 배, 치켜든 꼬리와 독침, 집게
    const pts = [[HY, -0.16, 0.14], [HY + 0.01, -0.3, 0.13], [HY + 0.03, -0.43, 0.115], [HY + 0.1, -0.56, 0.085], [HY + 0.24, -0.66, 0.078], [HY + 0.42, -0.68, 0.072], [HY + 0.59, -0.6, 0.066], [HY + 0.7, -0.46, 0.06]];
    pts.forEach(([y, z, r], i) => { const a = i < 3 ? 0 : -(i - 2) * 0.5; b.add(sculpt((x, Y, Z) => [x * r * (i < 3 ? 1.25 : 1), Y * r * 0.85, Z * 0.1], 20, 14, [0, 0, 0]), S, { p: [0, y, z], r: [a, 0, 0] }, 1); b.add(torus(r * 0.95, 0.012, 6, 22), S2, { p: [0, y, z], r: [a, 0, 0], s: [i < 3 ? 1.25 : 1, 0.88, 1] }, 1); for (const k of [-1, 1]) b.add(cone(0.012, 0.06, 5), S2, { p: [k * r * 0.6, y + r * 0.75 * Math.cos(a), z + r * 0.75 * Math.sin(a) * -1], r: [a, 0, -k * 0.4] }, 1); if (i < 7) b.add(ball(0.014, 8, 6), gl, { p: [0, y + r * 0.8 * Math.cos(a), z - r * 0.8 * Math.sin(-a)] }, 1); });
    b.add(ball(0.075, 16, 12), gl, { p: [0, HY + 0.73, -0.33], s: [0.9, 1, 1.25] }, 1); b.add(edge([[0, 0.028, 0.026], [0.1, 0.018, 0.016, 0.01], [0.22, 0.001, 0.001, -0.04]]), ch, { p: [0, HY + 0.71, -0.27], r: [0.75, 0, 0] }, 1);
    for (const k of [-1, 1]) { b.add(tube([[k * 0.1, HY - 0.01, 0.2], [k * 0.27, HY + 0.02, 0.32], [k * 0.27, HY - 0.02, 0.52]], 0.032, 16, 8), S, {}, 18); b.add(sculpt((x, y, z) => [x * 0.075, y * 0.055, z * 0.12], 18, 13, [k * 0.26, HY - 0.02, 0.6]), S, {}, 18); for (const q of [-1, 1]) b.add(edge([[0, 0.034, 0.024], [0.1, 0.026, 0.018, q * 0.022], [0.23, 0.001, 0.001, -q * 0.03]]), S2, { p: [k * 0.26 + q * 0.035, HY - 0.02, 0.66], r: [0, 0, HP] }, 18); }
  } else {
  // 배: 부푼 껍질과 독 무늬
  const ab = (e) => (x, y, z) => { const r = 0.27 * (1 + 0.14 * gs(z, -0.2, 0.5) + 0.025 * Math.sin(z * 14)) + e; return [x * r * 0.94, y * r * 0.86, z * r * 1.28]; }, C = [0, HY + 0.14, -0.43]; b.add(sculpt(ab(0), 34, 26, C), S, {}, 1);
  for (let i = 0; i < 5; i++) { const z = 0.45 - i * 0.24, y = Math.sqrt(1 - z * z), w = [0.2, 0.34, 0.3, 0.24, 0.14][i], f = ab(0.006); b.add(tube([-1, -0.5, 0, 0.5, 1].map((t) => { const x = t * w, l = Math.hypot(x, y, z), zz = z + Math.abs(t) * 0.12, q = f(x / l, y / l, zz / l); return [C[0] + q[0], C[1] + q[1], C[2] + q[2]]; }), 0.011, 12), gl, {}, 1); }
  for (let i = 0; i < 90; i++) { const u = (i * 0.618) % 1 * 6.283, v = 0.15 + ((i * 37) % 90) / 90 * 0.75, d = [Math.cos(u) * Math.sqrt(1 - v * v), v, Math.sin(u) * Math.sqrt(1 - v * v)], q = ab(0)(...d), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, V3(d))); b.add(cone(0.005, 0.075, 3), hair, { p: [C[0] + q[0], C[1] + q[1], C[2] + q[2]], r: [e.x, e.y, e.z] }, 1); }
  b.add(cone(0.04, 0.1, 8), S2, { p: [0, HY + 0.1, -0.8], r: [-HP, 0, 0] }, 1);
  }
  LEGS.forEach((l, i) => { const f = 2 + i * 2, m = l.knee.clone().lerp(l.foot, 0.52).add(l.dir.clone().multiplyScalar(0.075)); b.add(stick(l.hip, l.knee, 0.046, 0.031), S, {}, f); b.add(ball(0.037, 10, 8), S2, { p: l.knee.toArray() }, f + 1); b.add(stick(l.knee, m, 0.03, 0.021), S, {}, f + 1); b.add(stick(m, l.foot, 0.021, 0.006), S2, {}, f + 1);
    for (let q = 0; q < 6; q++) { const t = q / 6 + 0.08, p = l.knee.clone().lerp(m, t), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, l.dir.clone().multiplyScalar(0.9).add(new THREE.Vector3(0, 0.45, 0)).normalize())); b.add(cone(0.005, 0.07, 3), hair, { p: [p.x + l.dir.x * 0.04, p.y + 0.02, p.z + l.dir.z * 0.04], r: [e.x, e.y, e.z] }, f + 1); } });
  DET.k = 1; return b.occlude().build(true);
}
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
export class SpiderRig { // Rig과 같은 사용법. 다리는 네 개씩 번갈아 디딘다
  constructor(scorp = false) { this.scorp = scorp;
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); const W = [new THREE.Vector3(0, HY, 0), new THREE.Vector3(0, HY + 0.04, -0.15)], par = [-1, 0]; for (const l of LEGS) { W.push(l.hip, l.knee); par.push(0, par.length); } W.push(new THREE.Vector3(0, HY - 0.03, 0.28)); par.push(0);
    this.bones = W.map((w, i) => { const b = new THREE.Bone(); b.position.copy(w); if (par[i] >= 0) b.position.sub(W[par[i]]); return b; }); this.bones.forEach((b, i) => par[i] >= 0 && this.bones[par[i]].add(b));
    this.mat = makeMat('char'); this.mesh = new THREE.SkinnedMesh((scorp ? (scorpGeo ??= buildSpider(true)) : (spiderGeo ??= buildSpider())), this.mat); this.mesh.add(this.bones[0]); this.mesh.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(this.bones)); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.6, 0), 2); this.body.add(this.mesh);
    this.cur = new Float32Array(4); this.phase = Math.random() * 6; this.t = Math.random() * 9; this.w = 0; this.act = null; this.curl = 0; this.style = {};
  }
  bone() { return this.bones[18]; }
  play(clip) { this.act = { clip, t: 0 }; }
  stop() { this.act = null; }
  update(dt, vf, vs) {
    this.t += dt; const sp = Math.hypot(vf, vs); this.w = damp(this.w, clamp(sp / 1.5, 0, 1), 12, dt); this.phase += dt * (sp * 3.4 + 0.01) * (vf < -0.3 ? -1 : 1); let W = 0, H = 0; const a = this.act;
    if (a) { a.t += dt; const c = a.clip; if (a.t < c.tw) W = smooth(a.t / (c.tw * 0.7)); else if (a.t < c.tw + c.ta) { H = smooth((a.t - c.tw) / c.ta); W = 1 - H; } else { H = 1 - smooth((a.t - c.tw - c.ta) / (c.tr * 0.6)); if (a.t > c.tw + c.ta + c.tr) this.act = null; } }
    const c = this.cur, e = 1 - Math.exp(-(H > 0.1 ? 40 : 14) * dt); c[0] += (W * -0.42 + H * 0.22 - c[0]) * e; c[1] += (W * -0.09 + H * 0.05 + Math.sin(this.t * 2) * 0.008 - c[1]) * e; c[2] += (W - c[2]) * e; c[3] += (H - c[3]) * e;
    const B = this.bones; B[0].rotation.x = c[0]; B[0].position.y = HY + c[1] + Math.abs(Math.sin(this.phase * 2)) * 0.015 * this.w; B[1].rotation.x = Math.sin(this.t * 1.7) * 0.05 + c[2] * 0.35 - c[3] * 0.2; B[1].scale.setScalar(1 + Math.sin(this.t * 2.6) * 0.015); B[18].rotation.x = -c[2] * 0.7 + c[3] * 0.5 + Math.sin(this.t * 5) * 0.05;
    LEGS.forEach((l, i) => { const ph = this.phase * 2 + ((l.j + (l.k > 0 ? 1 : 0)) % 2) * Math.PI + l.j * 0.25, sw = Math.sin(ph) * 0.34 * this.w, up = Math.max(0, Math.cos(ph)) * 0.42 * this.w, fr = l.j === 0 ? 1 : l.j === 1 ? 0.25 : 0, lift = -up + c[0] * -l.dir.z * 0.9 * (1 - fr) - fr * (c[2] * 0.75 - c[3] * 0.35) - this.curl * 0.75; B[2 + i * 2].quaternion.copy(qa.setFromAxisAngle(UP, -l.k * sw)).multiply(qb.setFromAxisAngle(l.axis, lift)); B[3 + i * 2].quaternion.setFromAxisAngle(l.axis, up * 0.5 + fr * c[2] * -0.35 + this.curl * 1.5); });
  }
  tumble(rx) { const k = clamp(rx / -HP, 0, 1); this.curl = k; this.body.rotation.z = k * Math.PI; this.body.position.y = k * 1.0 * HY * 1.75; }
  dispose() { this.mesh.skeleton.dispose(); this.mat.dispose(); this.root.removeFromParent(); }
}

// ── 바위: 무작위 평면으로 깎은 볼록 다면체 ──
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
export function rock(sx, sy, sz, n = 16, det = 7) {
  const pl = Array.from({ length: n }, () => { const u = rnd() * 2 - 1, a = rnd() * 6.283, h = Math.sqrt(1 - u * u); return [Math.cos(a) * h, u, Math.sin(a) * h, 0.8 + rnd() * 0.22]; }), g = new THREE.IcosahedronGeometry(1, Math.max(2, Math.round(det * 0.72))), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let r = 1.12; for (const q of pl) { const d = x * q[0] + y * q[1] + z * q[2]; if (d > 0.05) r = Math.min(r, q[3] / d); } r *= 1 + 0.012 * Math.sin(x * 17 + y * 9) * Math.sin(z * 15); p.setXYZ(i, x * r * sx, y * r * sy, z * r * sz); } g.computeVertexNormals(); return g;
}
const ST = mat(0x77706a, 0.88), ST2 = mat(0x565059, 0.9), MO = mat(0x4a5a2c, 0.95, 0, 0, 1, PAT.cloth), LV = mat(0xff7a22, 0.5, 0, 3.2, 0);
export function golemModel(v = null) { return golem(v?.key ?? 'golem', v?.m ?? [ST, ST2, MO, LV], v?.eye ?? 0xffc04a, v?.extra); }
function golem(key, [ST, ST2, MO, LV], eyeC, extra) {
  seed = 7; const def = skeletonDef({ shW: 0.4, shY: 0.28, th: 0.34, sh: 0.34, foot: 0.12, up: 0.36, fo: 0.4, hipW: 0.18, spine: 0.13, chest: 0.24, neck: 0.36, head: 0.02 });
  const rig = make(key, def, (A, both, D) => {
    A('hips', rock(0.27, 0.17, 0.21), ST2); A('spine', rock(0.23, 0.17, 0.19), LV, { p: [0, 0.02, 0], s: 0.86 }); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; A('spine', rock(0.12, 0.12, 0.1, 12, 4), i % 2 ? ST : ST2, { p: [Math.sin(a) * 0.19, 0.04 + (i % 3) * 0.05, Math.cos(a) * 0.15] }); }
    A('chest', rock(0.42, 0.3, 0.3, 20, 9), ST, { p: [0, 0.16, -0.02] }); both((s, k) => { A('chest', rock(0.21, 0.18, 0.13, 13), ST, { p: [k * 0.19, 0.17, 0.215], r: [0, k * 0.3, k * 0.15] }); A('chest', rock(0.17, 0.15, 0.15, 12), ST2, { p: [k * 0.2, 0.37, -0.14] }); });
    A('chest', rock(0.085, 0.11, 0.06, 10, 5), LV, { p: [0, 0.15, 0.3] }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 0.3; A('chest', rock(0.05, 0.065, 0.045, 9, 3), ST2, { p: [Math.sin(a) * 0.115, 0.15 + Math.cos(a) * 0.14, 0.29], r: [0, 0, -a] }); }
    for (const [x, y, z, h, r] of [[-0.24, 0.5, -0.16, 0.36, -0.35], [-0.1, 0.52, -0.22, 0.28, -0.1], [0.12, 0.54, -0.2, 0.42, 0.18], [0.27, 0.47, -0.14, 0.26, 0.45], [-0.36, 0.42, -0.08, 0.22, -0.7]]) A('chest', cone(0.055, h, 5), LV, { p: [x, y, z], r: [-0.45, 0, -r] });
    for (let i = 0; i < 9; i++) A('chest', rock(0.1, 0.03, 0.08, 10, 3), MO, { p: [Math.sin(i * 2.4) * 0.3, 0.41 - Math.abs(Math.sin(i * 2.4)) * 0.06, Math.cos(i * 1.7) * 0.14 - 0.03] });
    // 작은 머리, 튀어나온 눈썹 바위
    A('head', rock(0.15, 0.15, 0.15, 14, 7), ST, { p: [0, 0.07, 0.09] }); A('head', rock(0.17, 0.05, 0.08, 11, 4), ST2, { p: [0, 0.125, 0.185], r: [0.25, 0, 0] }); A('head', rock(0.12, 0.06, 0.09, 11, 4), ST2, { p: [0, -0.035, 0.17] }); both((s, k) => { A('head', ball(0.026, 12, 9), mat(eyeC, 0.4, 0, 7, 0), { p: [k * 0.062, 0.072, 0.222], s: [1.3, 0.7, 0.6] }); A('head', rock(0.05, 0.09, 0.06, 10, 3), ST2, { p: [k * 0.145, 0.08, 0.08] }); });
    both((s, k) => {
      A('sh' + s, rock(0.22, 0.2, 0.21, 16, 7), ST, { p: [k * 0.06, 0.04, 0] }); A('sh' + s, rock(0.13, 0.03, 0.12, 10, 4), MO, { p: [k * 0.08, 0.225, 0] }); A('sh' + s, rock(0.13, 0.2, 0.13, 13), ST2, { p: [0, -0.2, 0] }); A('el' + s, ball(0.095, 14, 10), LV); A('el' + s, rock(0.17, 0.2, 0.17, 16, 7), ST, { p: [k * 0.01, -0.2, 0] }); A('el' + s, rock(0.09, 0.12, 0.08, 10, 4), ST2, { p: [k * 0.13, -0.14, 0.05] });
      A('ha' + s, rock(0.15, 0.13, 0.16, 15, 7), ST2, { p: [0, -0.09, 0] }); for (let i = 0; i < 4; i++) A('ha' + s, rock(0.055, 0.08, 0.043, 9, 3), ST, { p: [-k * 0.02, -0.2, 0.105 - i * 0.07], r: [0, 0, -k * 0.3] }); A('ha' + s, rock(0.05, 0.075, 0.05, 9, 3), ST, { p: [-k * 0.09, -0.12, 0.12], r: [-0.5, 0, 0] });
      A('th' + s, rock(0.16, 0.2, 0.16, 14), ST, { p: [0, -0.15, 0] }); A('kn' + s, ball(0.08, 12, 9), LV); A('kn' + s, rock(0.16, 0.19, 0.17, 15), ST2, { p: [0, -0.17, 0] }); A('kn' + s, rock(0.09, 0.08, 0.06, 10, 4), ST, { p: [0, -0.02, 0.12] }); A('fo' + s, rock(0.16, 0.085, 0.22, 14), ST, { p: [0, -0.05, 0.05] }); for (let i = -1; i <= 1; i++) A('fo' + s, rock(0.045, 0.04, 0.05, 9, 3), ST2, { p: [i * 0.085, -0.075, 0.25] });
    });
    extra?.(A, both, D);
  });
  rig.style = { lean: 0.22, stance: 0.2, guard: [[-0.1, 0, -0.32], [-0.45, 0, 0], [0, 0, 0], [-0.1, 0, 0.32], [-0.45, 0, 0], [0, 0, 0]], runArms: 0 }; rig.root.scale.setScalar(1.5); return rig;
}
let RG; export const rockGeo = () => { if (!RG) { seed = 99; const b = new Builder(); b.add(rock(0.42, 0.38, 0.42, 18, 7), ST); b.add(rock(0.3, 0.27, 0.3, 10, 4), LV, { p: [0.07, 0.09, 0.09] }); RG = b.build(); } return RG; };

// ── 망령 ──
export function wraithModel() {
  const def = skeletonDef({ shW: 0.21, chest: 0.21 }), C = mat(0x2b4350, 0.92, 0, 0, 1, PAT.cloth), C2 = mat(0x121c24, 0.95, 0, 0, 1, PAT.cloth), B = mat(0xa9b4b0, 0.55, 0, 0, 1, PAT.bone), gl = mat(0x5fe6ff, 0.5, 0, 6, 0), ir = mat(0x3c424a, 0.45, 0.9), dk = mat(0x05080a, 0.95);
  const rig = make('wraith', def, (A, both, D) => {
    // 다리 대신 뒤로 흩날리는 너덜한 천
    for (let q = 0; q < 3; q++) for (let i = 0; i < 10; i++) { const a0 = i / 10 * 6.283 + q * 0.3, h = [0.98, 0.76, 0.5][q] * (0.72 + ((i * 7 + q * 3) % 10) / 24), R = 0.135 + q * 0.018; A('hips', surf((u, v) => { const w = (1 - v ** 2.4 * 0.93), a = a0 + (u - 0.5) * 0.82 * w, r = R + 0.085 * Math.sin(v * 2.6) + 0.012 * Math.sin(a * 9 + v * 6); return [Math.sin(a) * r, 0.14 - v * h, Math.cos(a) * r * 0.88 - v * v * 0.42]; }, 7, 14, [0, null, -0.1], 0.004), q === 1 ? C2 : C); }
    A('spine', surf(wrapFn({ a: [0, 6.2832], y: [0.3, -0.08], r: (v, s) => 0.172 - v * 0.03 + Math.sin(s * 26) * 0.006, z: 0.8 }), 44, 9), C2, { soft: true }); A('chest', surf(wrapFn({ a: [0, 6.2832], y: [0.35, -0.05], r: (v, s) => 0.07 + 0.135 * Math.sin(Math.min(1, v * 1.7) * 1.57) - v * 0.02 + Math.sin(s * 26) * 0.006 * v, z: 0.78 }), 48, 13), C, { soft: true });
    for (let i = 0; i < 9; i++) { const a0 = i / 9 * 6.283; A('chest', surf((u, v) => { const w = 1 - v ** 2 * 0.9, a = a0 + (u - 0.5) * 0.95 * w, r = 0.1 + Math.sin(v * 1.6) * 0.2 + 0.01 * Math.sin(a * 8); return [Math.sin(a) * r, 0.37 - v * (0.3 + (i % 4) * 0.06) - Math.abs(Math.sin(a)) * 0.02, Math.cos(a) * r * 0.82]; }, 8, 10, [0, null, 0], 0.005), i % 2 ? C : C2); }
    for (const [y, r] of [[0.02, 0.35], [0.12, -0.3]]) for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; A('chest', torus(0.02, 0.0062, 5, 10), ir, { p: [Math.sin(a) * 0.208, y + Math.sin(a + r) * 0.05 * Math.sign(r), Math.cos(a) * 0.175], r: [i % 2 ? HP : 0, a, 0.4], s: [1, 1.35, 1] }); }
    A('head', ball(0.1, 18, 14), dk, { p: [0, 0.11, -0.02] }); const hd = (u, v) => { const a = 0.55 + u * 5.183, p = 0.03 + v * 2.6, sp = Math.sin(p), r = 0.158 + 0.009 * Math.sin(a * 8) * v; return [Math.sin(a) * sp * r * 0.92, 0.135 + Math.cos(p) * r * 1.25, Math.cos(a) * sp * r * 1.2 - 0.012 - Math.max(0, 1 - p) ** 2 * 0.17]; }; A('head', surf(hd, 48, 26, [0, 0.12, 0], 0.006), C); A('head', rim(hd, 0.009, 90), C2);
    A('head', sculpt((x, y, z) => { let r = 0.094; const ax = Math.abs(x), f = z > 0 ? 1 : 0; r *= 1 - 0.36 * gs(ax, 0.4, 0.18) * gs(y, -0.08, 0.19) * f; r *= 1 - 0.28 * gs(x, 0, 0.1) * gs(y, -0.42, 0.13) * f; r *= 1 + 0.1 * gs(ax, 0.62, 0.16) * gs(y, -0.34, 0.14) * f; r *= 1 - 0.4 * gs(x, 0, 0.27) * gs(y, -0.82, 0.16) * f; return [x * r * 0.84, y * r * 1.32, z * r * 1.1]; }, 44, 38, [0, 0.095, 0.022]), B); both((s, k) => A('head', ball(0.0135, 10, 8), gl, { p: [k * 0.034, 0.088, 0.103] })); A('head', cone(0.01, 0.026, 3), dk, { p: [0, 0.046, 0.112] }); for (let i = -3; i <= 3; i++) A('head', cone(0.0055, 0.032, 5), B, { p: [i * 0.0105, 0.004, 0.106 - i * i * 0.0014], r: [Math.PI, 0, 0] });
    both((s, k) => { A('sh' + s, surf(wrapFn({ a: [0, 6.2832], y: [0.05, -D.up - 0.03], r: (v, q) => (0.076 - v * 0.008 + Math.sin(q * 20 + v * 9) * 0.005) * Math.min(1, 0.3 + v * 12) }), 24, 13), C, { soft: true }); for (let i = 0; i < 6; i++) { const a0 = i / 6 * 6.283; A('el' + s, surf((u, v) => { const w = 1 - v ** 2.2 * 0.85, a = a0 + (u - 0.5) * 1.25 * w, r = 0.062 + v * v * 0.085; return [Math.sin(a) * r * 0.8, 0.03 - v * (0.24 + (i % 3) * 0.07) - Math.max(0, -Math.cos(a)) * 0.17 * v * v, Math.cos(a) * r - 0.04 * v * v]; }, 7, 9, [0, null, 0], 0.004), i % 2 ? C2 : C); }
      A('el' + s, limb(0.021, 0.015, D.fo, 9), B); A('ha' + s, sculpt((x, y, z) => [x * 0.021, y * 0.032, z * 0.034], 12, 9, [0, -0.02, 0]), B); for (let i = 0; i < 4; i++) { const g = torus(0.026, 0.0075, 6, 12, 3.9); g.rotateZ(k > 0 ? -1.8 : 0.05); A('ha' + s, g, B, { p: [0, -0.06, 0.033 - i * 0.021] }); } A('sh' + s, edge([[0, 0.045, 0.02], [0.12, 0.028, 0.012], [0.26, 0.001, 0.001]]), ir, { p: [k * 0.02, 0.05, 0], r: [-HP - 0.25, k * 0.7, 0] }); });
  });
  rig.style = { lean: 0.22, stance: 0, guard: [[-0.55, -0.35, -0.2], [-1.0, 0, 0], [0.2, 0, 0], [-0.85, -0.3, 0.2], [-0.9, 0, 0], [0, 0, 0]], runArms: 0 }; return rig;
}
