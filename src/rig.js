// 관절 골격 + 절차적 애니메이션. 캐릭터 한 명 = 드로우콜 1회(스킨드 메시)
import * as THREE from 'three';
import { clamp, damp, lerp, smooth } from './util.js';
import { makeMat } from './materials.js';

export const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'shR', 'elR', 'haR', 'shL', 'elL', 'haL', 'thR', 'knR', 'foR', 'thL', 'knL', 'foL'];
export const BI = Object.fromEntries(BONES.map((b, i) => [b, i]));
export const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15];

export function skeletonDef(o = {}) {
  const d = { th: 0.44, sh: 0.43, foot: 0.08, hipW: 0.1, spine: 0.12, chest: 0.2, neck: 0.31, head: 0.085, shW: 0.22, shY: 0.24, up: 0.29, fo: 0.27, ...o };
  d.hipY = d.th + d.sh + d.foot;
  d.pos = [[0, d.hipY, 0], [0, d.spine, 0], [0, d.chest, 0], [0, d.neck, 0], [0, d.head, 0], [-d.shW, d.shY, 0], [0, -d.up, 0], [0, -d.fo, 0], [d.shW, d.shY, 0], [0, -d.up, 0], [0, -d.fo, 0], [-d.hipW, -0.02, 0], [0, -d.th, 0], [0, -d.sh, 0], [d.hipW, -0.02, 0], [0, -d.th, 0], [0, -d.sh, 0]];
  d.world = []; d.pos.forEach((p, i) => { const v = new THREE.Vector3(...p); if (PARENT[i] >= 0) v.add(d.world[PARENT[i]]); d.world.push(v); });
  return d;
}

export class Rig {
  constructor(geo, def) {
    this.def = def; this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body);
    this.bones = BONES.map((n, i) => { const b = new THREE.Bone(); b.name = n; b.position.set(...def.pos[i]); b.rotation.order = 'YXZ'; return b; });
    this.bones.forEach((b, i) => PARENT[i] >= 0 && this.bones[PARENT[i]].add(b));
    this.mat = makeMat('char'); this.mesh = new THREE.SkinnedMesh(geo, this.mat);
    this.mesh.add(this.bones[0]); this.mesh.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(this.bones));
    this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.2);
    this.body.add(this.mesh);
    this.cur = new Float32Array(17 * 3); this.tgt = new Float32Array(17 * 3);
    this.phase = Math.random() * 6; this.t = Math.random() * 10; this.act = null; this.moveW = 0; this.runW = 0; this.lift = 0; this.style = {}; this.tuck = 0;
  }
  bone(n) { return this.bones[BI[n]]; }
  // clip: {w:준비자세, h:타격자세, f:마무리, tw,ta,tr}
  play(clip, speed = 1) { this.act = { clip, t: 0, speed }; }
  stop() { this.act = null; }
  update(dt, vf, vs, opt = {}) { // vf 전진 속도, vs 좌측 속도
    this.t += dt; const g = this.tgt, D = this.def, S = this.style, sp = Math.hypot(vf, vs);
    this.moveW = damp(this.moveW, clamp(sp / 1.6, 0, 1), 12, dt); this.runW = damp(this.runW, clamp((sp - 2.5) / 3.5, 0, 1), 8, dt);
    const w = this.moveW, run = this.runW, leg = D.th + D.sh; this.phase += dt * sp * (leg > 1.2 ? 2.2 : 3.0) / (0.72 + run * 0.5) / leg * 0.87;
    const p = this.phase, si = Math.sin(p), co = Math.cos(p), back = vf < -0.3 ? -1 : 1, A = lerp(0.48, 0.88, run) * w, kB = lerp(0.75, 1.55, run) * w;
    const set = (b, x, y, z) => { const i = BI[b] * 3; g[i] = x; g[i + 1] = y; g[i + 2] = z; };
    const br = Math.sin(this.t * 1.9), hy = sp > 0.4 ? clamp(Math.atan2(vs * back, Math.abs(vf) + 0.01), -0.95, 0.95) * w : 0, st = 1 - w;
    const lean = (S.lean ?? 0) + run * 0.2 * back + w * 0.05 * back, arm = lerp(0.34, 0.85, run) * w;
    set('hips', run * 0.05, hy + st * (S.stance ?? 0.28) * -1 + si * 0.1 * w * back, 0);
    set('spine', lean * 0.5 + 0.03 * br * st, -hy * 0.6 + st * 0.12 - si * 0.12 * w * back, 0); set('chest', lean * 0.5 + 0.02 * br, -hy * 0.4 + st * 0.12 - si * 0.12 * w * back, 0);
    set('neck', -lean * 0.4, 0, 0); set('head', -lean * 0.45 + 0.02 * br, (S.head ?? 0), S.headZ ?? 0);
    const leg1 = (s, c, t, k, f, stx, stz, sk) => { const a = s * A * back + st * stx - 0.12 * w, kk = Math.max(0, -c) * kB + 0.1 * w + st * sk; set(t, a, 0, stz * st); set(k, kk, 0, 0); set(f, -(a + kk) * 0.85 + Math.max(0, s) * 0.4 * w, 0, 0); };
    leg1(si, co * back, 'thR', 'knR', 'foR', 0.16, -0.1, 0.24); leg1(-si, -co * back, 'thL', 'knL', 'foL', -0.26, 0.1, 0.28);
    const g0 = S.guard ?? [[-0.35, -0.15, -0.24], [-0.95, 0, 0], [0.4, 0, 0], [-0.25, 0.1, 0.28], [-0.7, -0.5, 0], [0, 0, 0]];
    const ar = run * 0.7 * (S.runArms ?? 1); set('shR', lerp(g0[0][0], 0.1, ar) - si * arm * back + br * 0.02, g0[0][1], g0[0][2]); set('elR', lerp(g0[1][0], -1.25, ar), g0[1][1], g0[1][2]); set('haR', lerp(g0[2][0], 0.9, ar), g0[2][1], g0[2][2]);
    set('shL', lerp(g0[3][0], 0.05, ar) + si * arm * back + br * 0.02, g0[3][1], g0[3][2]); set('elL', lerp(g0[4][0], -1.35, ar), g0[4][1], g0[4][2]); set('haL', ...g0[5]);

    let rate = 16, lift = 0; const a = this.act;
    if (a) { // 준비 → 타격 → 마무리
      a.t += dt * a.speed; const c = a.clip; let from, to, k, wt; const t = a.t;
      if (t < c.tw) { from = to = c.w; k = 0; wt = smooth(t / (c.tw * 0.7)); rate = 18; }
      else if (t < c.tw + c.ta) { from = c.w; to = c.h; k = (t - c.tw) / c.ta; k = k * k * (3 - 2 * k); wt = 1; rate = 48; }
      else { from = c.h; to = c.f ?? c.h; k = smooth((t - c.tw - c.ta) / (c.tr * 0.6)); wt = 1 - smooth((t - c.tw - c.ta - c.tr * 0.5) / (c.tr * 0.5)); rate = 20; }
      const still = 1 - this.moveW * 0.75;
      for (const b in to) { if (b === 'lift') { lift = lerp(from.lift ?? 0, to.lift ?? 0, k) * wt; continue; } const i = BI[b] * 3, legB = i >= 33, ww = legB ? wt * still : wt, fa = from[b] ?? to[b]; for (let j = 0; j < 3; j++) g[i + j] = lerp(g[i + j], lerp(fa[j], to[b][j], k), ww); }
      if (t >= c.tw + c.ta + c.tr) this.act = null;
    }
    if (this.tuck > 0.01) { const u = this.tuck, q = { spine: [0.7, 0, 0], chest: [0.6, 0, 0], neck: [0.5, 0, 0], head: [0.4, 0, 0], thR: [-1.9, 0, -0.1], knR: [2.2, 0, 0], thL: [-2, 0, 0.1], knL: [2.1, 0, 0], shR: [-0.9, 0, -0.2], elR: [-1.7, 0, 0], shL: [-1, 0, 0.2], elL: [-1.7, 0, 0] }; for (const b in q) for (let j = 0; j < 3; j++) g[BI[b] * 3 + j] = lerp(g[BI[b] * 3 + j], q[b][j], u); rate = 40; }
    const e = 1 - Math.exp(-rate * dt);
    for (let i = 0; i < 17; i++) { const o = i * 3; for (let j = 0; j < 3; j++) this.cur[o + j] += (g[o + j] - this.cur[o + j]) * e; this.bones[i].rotation.set(this.cur[o], this.cur[o + 1], this.cur[o + 2]); }
    // 낮은 발이 항상 바닥에 닿도록 골반 높이 결정
    const c = this.cur, ext = (t, k) => { const a1 = c[t * 3], a2 = a1 + c[k * 3]; return (D.th * Math.cos(a1) + D.sh * Math.cos(a2)) * Math.cos(c[t * 3 + 2]); };
    this.lift = damp(this.lift, lift, 25, dt); const air = run * w * 0.035 * Math.abs(co);
    this.bones[0].position.y = Math.max(ext(11, 12), ext(14, 15)) + D.foot + 0.02 + this.lift + air;
  }
  // 몸 전체를 무게중심 기준으로 회전 (구르기, 쓰러짐)
  tumble(rx, cy = 0.55, rz = 0) { const b = this.body; b.rotation.set(rx, 0, rz); b.position.set(Math.sin(rz) * cy, cy - Math.cos(rx) * Math.cos(rz) * cy, -Math.sin(rx) * cy); }
  dispose() { this.mesh.skeleton.dispose(); this.mat.dispose(); this.root.removeFromParent(); }
}

// ── 동작 ─────────────────────────────────────────────
const stR = { thR: [0.5, 0, -0.08], knR: [0.25, 0, 0], foR: [-0.3, 0, 0], thL: [-0.62, 0, 0.08], knL: [0.7, 0, 0], foL: [-0.08, 0, 0] };
const stL = { thL: [0.5, 0, 0.08], knL: [0.25, 0, 0], foL: [-0.3, 0, 0], thR: [-0.62, 0, -0.08], knR: [0.7, 0, 0], foR: [-0.08, 0, 0] };
export const POSE = {
  slashR: { // 오른쪽 → 왼쪽 베기
    w: { ...stL, hips: [0, -0.35, 0], spine: [0, -0.45, 0], chest: [0, -0.6, 0], head: [0, 0.9, 0], shR: [-1.35, -1.1, 0], elR: [-1.1, 0, 0], haR: [0.7, 0, 0], shL: [-0.9, 0.2, 0.2], elL: [-1.1, 0, 0] },
    h: { ...stR, hips: [0, 0.2, 0], spine: [0.12, 0.35, 0], chest: [0.12, 0.5, 0], head: [0, -0.6, 0], shR: [-1.25, 0.65, 0], elR: [-0.1, 0, 0], haR: [1.2, 0, 0], shL: [0.4, 0, 0.5], elL: [-0.9, 0, 0] },
    f: { ...stR, hips: [0, 0.3, 0], spine: [0.12, 0.45, 0], chest: [0.12, 0.6, 0], head: [0, -0.7, 0], shR: [-0.95, 1.05, 0], elR: [-0.5, 0, 0], haR: [1.2, 0, 0], shL: [0.5, 0, 0.5], elL: [-0.9, 0, 0] } },
  slashL: { // 왼쪽 → 오른쪽 베기
    w: { ...stR, hips: [0, 0.3, 0], spine: [0.1, 0.45, 0], chest: [0.1, 0.6, 0], head: [0, -0.8, 0], shR: [-1.2, 1.15, 0], elR: [-1.2, 0, 0], haR: [0.8, 0, 0], shL: [0.4, 0, 0.4], elL: [-0.9, 0, 0] },
    h: { ...stL, hips: [0, -0.2, 0], spine: [0.1, -0.35, 0], chest: [0.05, -0.45, 0], head: [0, 0.7, 0], shR: [-1.4, -0.75, 0], elR: [-0.1, 0, 0], haR: [1.15, 0, 0], shL: [-0.7, 0, 0.5], elL: [-0.8, 0, 0] },
    f: { ...stL, hips: [0, -0.3, 0], spine: [0.05, -0.45, 0], chest: [0, -0.55, 0], head: [0, 0.8, 0], shR: [-1.1, -1.2, 0], elR: [-0.4, 0, 0], haR: [1.0, 0, 0], shL: [-0.7, 0, 0.5], elL: [-0.8, 0, 0] } },
  over: { // 내려찍기
    w: { ...stL, spine: [-0.25, -0.15, 0], chest: [-0.28, -0.2, 0], head: [0.35, 0.2, 0], shR: [-2.75, -0.1, 0], elR: [-1.1, 0, 0], haR: [0.2, 0, 0], shL: [-2.5, -0.35, 0], elL: [-1.2, 0, 0], lift: 0.1 },
    h: { ...stR, spine: [0.4, 0.05, 0], chest: [0.4, 0.05, 0], head: [-0.5, 0, 0], shR: [-0.95, 0.2, 0], elR: [-0.12, 0, 0], haR: [1.25, 0, 0], shL: [-0.95, -0.3, 0], elL: [-0.5, 0, 0] },
    f: { ...stR, spine: [0.45, 0.05, 0], chest: [0.4, 0.05, 0], head: [-0.5, 0, 0], shR: [-0.7, 0.2, 0], elR: [-0.2, 0, 0], haR: [1.25, 0, 0], shL: [-0.7, -0.3, 0], elL: [-0.5, 0, 0] } },
  spin: {
    w: { ...stL, spine: [0.1, -0.5, 0], chest: [0, -0.6, 0], shR: [-1.3, -0.9, 0], elR: [-0.4, 0, 0], haR: [1, 0, 0] },
    h: { ...stR, spine: [0.12, -0.1, 0], chest: [0.1, -0.1, 0], shR: [-1.45, -1.25, 0], elR: [-0.05, 0, 0], haR: [1.45, 0, 0], shL: [-1.1, 1, 0], elL: [-0.4, 0, 0] } },
  thrust: {
    w: { ...stL, hips: [0, -0.5, 0], spine: [0.1, -0.5, 0], chest: [0, -0.5, 0], head: [0, 1.1, 0], shR: [0.5, -0.2, -0.3], elR: [-1.8, 0, 0], haR: [1.3, 0, 0], shL: [-1.2, 0.2, 0], elL: [-0.4, 0, 0] },
    h: { ...stR, hips: [0, 0.3, 0], spine: [0.25, 0.3, 0], chest: [0.2, 0.35, 0], head: [-0.2, -0.6, 0], shR: [-1.45, 0.1, 0], elR: [-0.05, 0, 0], haR: [1.45, 0, 0], shL: [0.6, 0, 0.4], elL: [-0.6, 0, 0] } },
  claw: {
    w: { ...stL, spine: [-0.15, 0, 0], chest: [-0.2, 0, 0], head: [0.2, 0, 0], shR: [-2.3, -0.7, 0], elR: [-1.1, 0, 0], shL: [-2.3, 0.7, 0], elL: [-1.1, 0, 0], lift: 0.05 },
    h: { ...stR, spine: [0.55, 0, 0], chest: [0.45, 0, 0], head: [-0.6, 0, 0], shR: [-1, 0.5, 0], elR: [-0.2, 0, 0], shL: [-1, -0.5, 0], elL: [-0.2, 0, 0], lift: 0.12 } },
  bow: {
    w: { hips: [0, -0.9, 0], spine: [0, -0.15, 0], chest: [0, -0.15, 0], head: [0, 1.15, 0], shL: [-1.5, 1.15, 0], elL: [-0.05, 0, 0], haL: [1.5, 0, 0], shR: [-1.5, 0.5, 0], elR: [-2.3, 0, 0], haR: [0.5, 0, 0] },
    h: { hips: [0, -0.9, 0], spine: [0, -0.2, 0], chest: [0, -0.2, 0], head: [0, 1.15, 0], shL: [-1.5, 1.2, 0], elL: [-0.05, 0, 0], haL: [1.5, 0, 0], shR: [-1.4, -0.7, 0], elR: [-1.7, 0, 0], haR: [0.2, 0, 0] } },
  cast: {
    w: { spine: [-0.15, 0, 0], chest: [-0.2, 0, 0], head: [0.1, 0, 0], shR: [-2.5, -0.5, 0], elR: [-0.6, 0, 0], shL: [-2.5, 0.5, 0], elL: [-0.6, 0, 0], lift: 0.06 },
    h: { spine: [0.25, 0, 0], chest: [0.2, 0, 0], head: [-0.3, 0, 0], shR: [-1.4, 0.1, 0], elR: [-0.15, 0, 0], shL: [-1.4, -0.1, 0], elL: [-0.15, 0, 0] } },
  hurt: { w: { spine: [-0.3, 0.2, 0], chest: [-0.3, 0.25, 0], head: [-0.35, 0, 0.1], shR: [-0.2, -0.5, -0.5], elR: [-0.7, 0, 0], shL: [-0.2, 0.4, 0.6], elL: [-0.8, 0, 0] }, h: { spine: [-0.1, 0.1, 0], chest: [0.1, 0.1, 0], head: [0.1, 0, 0] } },
  drink: { w: { head: [-0.35, 0, 0], shL: [-1.7, -0.45, 0], elL: [-2.1, 0, 0] }, h: { head: [-0.45, 0, 0], shL: [-1.85, -0.45, 0], elL: [-2.2, 0, 0] } },
  roar: { w: { spine: [0.35, 0, 0], chest: [0.35, 0, 0], head: [0.3, 0, 0], shR: [-0.5, 0.3, 0], elR: [-1.3, 0, 0], shL: [-0.5, -0.3, 0], elL: [-1.3, 0, 0] }, h: { ...stR, spine: [-0.25, 0, 0], chest: [-0.35, 0, 0], head: [-0.4, 0, 0], shR: [-0.4, -0.9, -0.9], elR: [-0.5, 0, 0], haR: [0.8, 0, 0], shL: [-0.4, 0.9, 0.9], elL: [-0.5, 0, 0] } },
};
export const clip = (pose, tw, ta, tr) => ({ ...POSE[pose], tw, ta, tr });
