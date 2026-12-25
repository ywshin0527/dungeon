// 무기별 필살기. 게이지 100에서 E 키로 발동하며 시전 중에는 무적.
import * as THREE from 'three';
import { clip } from './rig.js';
import { audio } from './audio.js';
import { rockGeo } from './monsters.js';
import { ULTS2 } from './weapons2.js';
import { ULTS3 } from './arsenal.js';
import { rand, clamp, lerp, TAU } from './util.js';

const HP = Math.PI / 2, dx = Math.sin, dz = Math.cos;
export const ULTS = {
  // 장검: 거대한 불꽃 검이 적들 위로 쏟아진다
  swords(g, p, c) {
    const E = [[0.1, () => p.rig.play(clip('roar', 0.35, 0.2, 1.2))]], w = g.weapon('sword', c, 2.5);
    const drop = (x, z, s, r, dmg, po) => g.addFall({ geo: w.geo, scale: s, x, z, y0: 11, y1: s * 0.74, T: 0.3, stay: 1.1, rot: [HP, rand(0, TAU), 0], c, land: () => { g.ultHit(x, z, r, dmg, po); g.blast(x, z, r * 1.15, c, 26); g.shake(0.3); } });
    for (let i = 0; i < 9; i++) E.push([0.5 + i * 0.12, () => { const L = g.targets(13), e = L.length ? L[i % L.length] : null, a = i / 9 * TAU, [x, z] = e ? [e.x + rand(-0.4, 0.4), e.z + rand(-0.4, 0.4)] : g.spot(p.x + dx(a) * 4, p.z + dz(a) * 4); drop(x, z, 2.6, 2.3, 1.7, 2.5); }]);
    E.push([1.75, () => { const e = g.targets(13)[0], [x, z] = e ? [e.x, e.z] : g.spot(p.x + dx(p.yaw) * 4, p.z + dz(p.yaw) * 4); g.fx.decal(3, x, z, 5.5, 0.5, c); drop(x, z, 6.5, 6, 4.5, 14); g.shake(0.6); }]); return { D: 2.0, E };
  },
  // 대검: 높이 뛰어올라 세 겹의 충격파
  fall(g, p, c) {
    const t = g.targets(11)[0], d = t ? clamp(Math.hypot(t.x - p.x, t.z - p.z) - 1.2, 0, 9) : 4; if (t) p.yaw = Math.atan2(t.x - p.x, t.z - p.z); const vx = dx(p.yaw) * d / 0.75, vz = dz(p.yaw) * d / 0.75;
    const ring = (r, m, po) => () => { const x = p.x + dx(p.yaw), z = p.z + dz(p.yaw); g.ultHit(x, z, r, m, po); g.blast(x, z, r * 1.1, c, 70); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; g.fx.spawn(x + dx(a) * r * 0.7, 0.1, z + dz(a) * r * 0.7, { vx: dx(a) * 2, vy: rand(5, 11), vz: dz(a) * 2, g: 13, life: 0.9, size: 0.5, c: new THREE.Color(c) }); } g.shake(1); };
    return { D: 2.1, E: [[0.12, () => { p.rig.play(clip('over', 1.02, 0.16, 0.9)); audio.play('heavy'); g.blast(p.x, p.z, 2.5, c, 30); }], [1.25, ring(5.5, 7.5, 20)], [1.5, ring(7.5, 4, 8)], [1.75, ring(9.5, 4, 8)]], tick: (t) => { const k = clamp((t - 0.35) / 0.88, 0, 1); p.y = Math.sin(k * Math.PI) ** 0.8 * 3.4; if (k > 0 && k < 0.85) return [vx, vz]; if (k >= 0.8) g.weaponTrail(p); } };
  },
  // 쌍검: 적 사이를 순간이동하며 난무
  blink(g, p, c) {
    const E = []; for (let i = 0; i < 12; i++) E.push([0.3 + i * 0.11, () => { const L = g.targets(13), e = L[i % Math.max(1, L.length)], ox = p.x, oz = p.z; if (e) { for (let k = 0; k < 8; k++) { const a = rand(0, TAU), R = e.r + 0.9, x = e.x + dx(a) * R, z = e.z + dz(a) * R; if (g.free(x, z)) { p.x = x; p.z = z; break; } } p.yaw = Math.atan2(e.x - p.x, e.z - p.z); p.cape.first = true; } p.rig.play(clip(i % 2 ? 'slashLL' : 'slashR', 0.02, 0.06, 0.1)); g.fx.bolt(ox, 1.2, oz, p.x, 1.2, p.z, c, 0.22); g.fx.burst(p.x, 1.1, p.z, 16, c, { speed: 4, life: 0.5 }); g.fx.decal(1, p.x, p.z, 2.6, 0.3, c, { i: 0.7 }); audio.play('swing'); g.ultHit(p.x + dx(p.yaw), p.z + dz(p.yaw), 2.4, 0.85, 1.6, true); }]);
    E.push([1.75, () => { p.rig.play(clip('cross', 0.08, 0.08, 0.35)); audio.play('dodge'); }], [1.86, () => { g.ultHit(p.x, p.z, 5, 3.2, 8, true); g.blast(p.x, p.z, 5.5, c, 60); g.shake(0.8); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; g.fx.bolt(p.x, 1, p.z, p.x + dx(a) * 5, 0.8, p.z + dz(a) * 5, c, 0.2); } }]); return { D: 2.15, E, tick: () => g.weaponTrail(p) };
  },
  // 도끼: 끌어당기며 도는 소용돌이, 맞힌 만큼 회복
  maelstrom(g, p, c) {
    const E = [[0.1, () => p.rig.play(clip('spin', 0.25, 2.2, 0.3))]]; for (let i = 0; i < 15; i++) E.push([0.35 + i * 0.14, () => { audio.play(i % 2 ? 'swing' : 'heavy'); g.fx.decal(1, p.x, p.z, 4.6, 0.32, c, { i: 0.8 }); const n = g.ultHit(p.x, p.z, 4.4, 0.95, 1.3); if (n) p.hp = Math.min(p.s.hp, p.hp + p.s.hp * 0.014 * Math.min(3, n)); }]);
    E.push([2.5, () => { g.ultHit(p.x, p.z, 6, 3.5, 12); g.blast(p.x, p.z, 6.5, c, 80); g.shake(0.9); }]);
    return { D: 2.7, E, tick: (t, dt, mx, mz) => { if (t < 0.3 || t > 2.45) return; p.yaw += dt * -TAU * 2.8; g.weaponTrail(p); for (let i = 0; i < 3; i++) { const a = rand(0, TAU), r = rand(1.5, 5); g.fx.spawn(p.x + dx(a) * r, rand(0.1, 2.4), p.z + dz(a) * r, { vx: dz(a) * 8 - dx(a) * 3, vy: rand(0, 2), vz: -dx(a) * 8 - dz(a) * 3, g: 0, life: 0.45, size: 0.2, c: new THREE.Color(c) }); } for (const e of g.targets(9)) if (!e.def.boss) { const d = Math.hypot(p.x - e.x, p.z - e.z); if (d > 1.6) { e.vx += (p.x - e.x) / d * 42 * dt; e.vz += (p.z - e.z) / d * 42 * dt; } } return [mx * 4.2, mz * 4.2]; } };
  },
  // 창: 일직선을 꿰뚫는 번개 줄기
  beam(g, p, c) {
    const E = [[0.08, () => { const e = g.targets(15)[0]; if (e) p.yaw = Math.atan2(e.x - p.x, e.z - p.z); p.rig.play(clip('jab', 0.45, 0.1, 1.6)); g.fx.decal(3, p.x, p.z, 2.4, 0.6, c); }]];
    const reach = () => { let R = 1; while (R < 17 && !g.d.solid(Math.floor((p.x + dx(p.yaw) * R) / 2), Math.floor((p.z + dz(p.yaw) * R) / 2))) R += 0.5; return R; };
    for (let i = 0; i < 11; i++) E.push([0.52 + i * 0.1, () => { const R = reach(), sx = dx(p.yaw), sz = dz(p.yaw), X = p.x + sx * R, Z = p.z + sz * R; for (let k = 0; k < 2; k++) g.fx.bolt(p.x + sx, 1.25, p.z + sz, X, 1.2 + rand(-0.4, 0.4), Z, k ? 0xe8f6ff : c, k ? 0.16 : 0.75); if (i % 2 === 0) { const r = rand(3, R); g.fx.bolt(p.x + sx * r, 6, p.z + sz * r, p.x + sx * r, 0.1, p.z + sz * r, c, 0.2); } const S = new Set(); for (const e of g.enemies) { const ex = e.x - p.x, ez = e.z - p.z, a = ex * sx + ez * sz, s = Math.abs(ex * sz - ez * sx); if (e.hp > 0 && a > -0.5 && a < R + 1 && s < 1.5 + e.r) { S.add(e); g.damage(e, 1.2, 2, p.yaw, false, { ult: true }); } } g.boomLight(p.x + sx * 4, 1.5, p.z + sz * 4, c, 70); g.shake(0.25); audio.play('fire'); }]);
    E.push([1.72, () => { const e = g.targets(16, 0.5)[0], R = Math.min(reach(), e ? Math.hypot(e.x - p.x, e.z - p.z) : 8), x = p.x + dx(p.yaw) * R, z = p.z + dz(p.yaw) * R; for (let i = 0; i < 6; i++) g.fx.bolt(x + rand(-3, 3), 6.5, z + rand(-3, 3), x, 0.1, z, c, 0.3); g.ultHit(x, z, 5, 4.2, 12); g.blast(x, z, 5.5, c, 80); g.shake(1); }]);
    return { D: 2.1, E, tick: (t, dt) => { const e = g.targets(15, 1.2)[0]; if (e && t > 0.5 && t < 1.6) { let a = Math.atan2(e.x - p.x, e.z - p.z) - p.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); p.yaw += clamp(a, -1.4 * dt, 1.4 * dt); } } };
  },
  // 낫: 거대한 낫 네 자루가 돌며 수확
  harvest(g, p, c) {
    const w = g.weapon('scythe', c, 2.5), E = [[0.05, () => { p.rig.play(clip('roar', 0.3, 0.3, 1.6)); for (let i = 0; i < 4; i++) g.addFall({ geo: w.geo, scale: 3.4, x: p.x, z: p.z, T: 2.35, stay: 0.01, move: (m, t) => { const a = i * HP + t * 7.5, k = Math.min(1, t * 3); m.position.set(p.x + dx(a) * 1.4 * k, 1.1, p.z + dz(a) * 1.4 * k); m.rotation.set(0, a, HP); m.scale.setScalar(0.5 + 2.9 * k); } }); }]];
    for (let i = 0; i < 15; i++) E.push([0.35 + i * 0.13, () => { audio.play(i % 2 ? 'swing' : 'heavy'); g.ultHit(p.x, p.z, 5.6, 0.95, 1.2); g.fx.decal(1, p.x, p.z, 6, 0.3, c, { i: 0.5 }); }]); E.push([2.4, () => { g.ultHit(p.x, p.z, 7, 4, 12); g.blast(p.x, p.z, 7.5, c, 90); g.shake(0.9); for (let i = 0; i < 8; i++) g.fireOwn('orb', i / 8 * TAU, { dmg: 0.6, poise: 1, seek: true, v: 9, life: 2, ult: true }); }]); return { D: 2.6, E, tick: (t, dt, mx, mz) => [mx * 3.4, mz * 3.4] };
  },
  // 지팡이: 유성우
  cataclysm(g, p, c) {
    const E = [[0.05, () => p.rig.play(clip('cast', 0.4, 0.2, 1.7))]]; for (let i = 0; i < 16; i++) E.push([0.4 + i * 0.09, () => { const L = g.targets(14), e = L.length ? L[i % L.length] : null, a = rand(0, TAU), [x, z] = e ? [e.x + rand(-0.9, 0.9), e.z + rand(-0.9, 0.9)] : g.spot(p.x + dx(a) * rand(2, 7), p.z + dz(a) * rand(2, 7)); g.meteor(x, z, 0.95, 2.4, 1.2, 1.5, 0.32, true); }]);
    E.push([1.85, () => { const e = g.targets(14)[0], [x, z] = e ? [e.x, e.z] : g.spot(p.x + dx(p.yaw) * 5, p.z + dz(p.yaw) * 5); g.meteor(x, z, 6, 6.5, 4, 16, 0.5, true); }]); return { D: 2.35, E };
  },
  // 활: 불사조 다섯 마리
  phoenix(g, p, c) {
    const E = [[0.05, () => { const e = g.targets(16)[0]; if (e) p.yaw = Math.atan2(e.x - p.x, e.z - p.z); p.rig.play(clip('bow', 0.75, 0.08, 0.2)); g.fx.decal(3, p.x, p.z, 3, 1, c); }]];
    for (let i = 0; i < 5; i++) E.push([0.85 + i * 0.2, () => { const e = g.targets(16, 1.4)[0]; if (e) p.yaw = Math.atan2(e.x - p.x, e.z - p.z); p.rig.play(clip('bow', 0.03, 0.05, 0.12)); for (const o of [0, 1]) { const m = g.fx.orb(o ? 0xffe0a0 : c, o ? 1.6 : 4.4, !o); if (!m) continue; m.rotation.order = 'YXZ'; m.rotation.set(-0.7, p.yaw + Math.PI, 0); if (!o) g.shots.push({ m, wave: true, own: true, ult: true, x: p.x, z: p.z, y: 1.3, yaw: p.yaw, v: 22, life: 0.85, r: 2, dmg: 3.7, poise: 6, hits: new Set(), c }); else m.visible = false; } g.blast(p.x, p.z, 2, c, 16); g.boomLight(p.x, 1.4, p.z, c, 80); audio.play('fire'); audio.play('bow'); g.shake(0.5); }]); return { D: 1.95, E };
  },
  // 건틀릿: 20연타 뒤 마무리
  hundred(g, p, c) {
    const E = []; for (let i = 0; i < 20; i++) E.push([0.25 + i * 0.075, () => { const e = g.targets(9)[0]; if (e) { p.yaw = Math.atan2(e.x - p.x, e.z - p.z); const d = Math.hypot(e.x - p.x, e.z - p.z) - e.r - 1; p.ultD = Math.max(0, d); } else p.ultD = 0; p.rig.play(clip(i % 2 ? 'punchL' : 'punchR', 0.015, 0.04, 0.1)); audio.play('swing'); g.ultHit(p.x + dx(p.yaw) * 1.4, p.z + dz(p.yaw) * 1.4, 1.9, 0.72, 0.9); for (let k = 0; k < 2; k++) g.fx.burst(p.x + dx(p.yaw) * rand(1, 2), rand(0.7, 1.7), p.z + dz(p.yaw) * rand(1, 2), 6, c, { speed: 4, life: 0.25 }); g.boomLight(p.x + dx(p.yaw), 1.3, p.z + dz(p.yaw), c, 34); }]);
    E.push([1.8, () => { p.ultD = 0; p.rig.play(clip('punchR', 0.22, 0.07, 0.4)); audio.play('roar'); }], [2.05, () => { const x = p.x + dx(p.yaw) * 2, z = p.z + dz(p.yaw) * 2; g.ultHit(x, z, 4.6, 5.5, 20); g.blast(x, z, 5.5, c, 90); g.shake(1); g.fireOwn('orb', p.yaw, { dmg: 1.5, poise: 4, pierce: true, size: 3.4, v: 19, life: 0.7, ult: true }); }]); return { D: 2.35, E, tick: () => { const v = Math.min(18, (p.ultD ?? 0) * 12); p.ultD = Math.max(0, (p.ultD ?? 0) - v / 60); return [dx(p.yaw) * v, dz(p.yaw) * v]; } };
  },
  // 망치: 집채만 한 망치를 내리친다
  colossus(g, p, c) {
    const S = 7.5, w = g.weapon('hammer', c, 2.5); let X = 0, Z = 0;
    const E = [[0.05, () => { const e = g.targets(11)[0]; if (e) p.yaw = Math.atan2(e.x - p.x, e.z - p.z); const R = e ? clamp(Math.hypot(e.x - p.x, e.z - p.z), 3, 9) : 6; X = p.x + dx(p.yaw) * R; Z = p.z + dz(p.yaw) * R; p.rig.play(clip('over', 0.95, 0.14, 0.8)); g.fx.decal(3, X, Z, 5, 1.1, c, { i: 1.4 }); audio.play('roar');
      g.addFall({ geo: w.geo, scale: S, x: X - dx(p.yaw) * 0.86 * S, z: Z - dz(p.yaw) * 0.86 * S, y0: 1.5, y1: 0.2 * S, T: 1.05, stay: 1.0, swing: -2.1, rot: [0, p.yaw, 0], c, land: () => { g.ultHit(X, Z, 7, 9, 60); for (let i = 0; i < 3; i++) g.fx.decal(1, X, Z, 5 + i * 3, 0.5 + i * 0.25, c); g.blast(X, Z, 7.5, c, 90); g.shake(1); g.hitstop(0.12); } }); }]];
    for (const t of [1.5, 1.8]) E.push([t, () => { g.ultHit(X, Z, 8, 2.2, 4); g.blast(X + rand(-2, 2), Z + rand(-2, 2), 6, c, 40); for (let i = 0; i < 3; i++) { const a = rand(0, TAU), r = rand(1, 5), x = X + dx(a) * r, z = Z + dz(a) * r; g.fx.bolt(x, 6.3, z, x, 0.1, z, c, 0.26); } g.shake(0.5); }]);
    return { D: 2.0, E };
  },
};

// Game에 섞어 넣는 필살기 공통 기능
Object.assign(ULTS, ULTS2, ULTS3);
export const ultMixin = {
  gainUlt(v) { const p = this.p; if (p.state === 'ult' || p.ultLock > 0 || p.dead) return; const o = p.ult; p.ult = Math.min(100, p.ult + v * (p.wd.pa?.ult ?? 1) * (p.wd.trait?.[2].ult ?? 1)); if (o < 100 && p.ult >= 100) { audio.play('level'); this.ui.toast('필살기 준비 완료!', p.wd.css); this.fx.decal(1, p.x, p.z, 2.6, 0.6, p.wd.color); } },
  startUlt() {
    const p = this.p, u = p.wd.ult; p.ult = 0; p.state = 'ult'; p.t = 0; p.inv = 0.3; p.combo = 0; p.queued = null; p.lungeT = 0; p.rig.tuck = 0; p.rig.tumble(0); p.rig.stop(); p.hitSet.clear(); p.ultN = 0; p.ulti = ULTS[u.id](this, p, p.wd.color); p.ultLock = p.ulti.D + 1.2;
    this.ui.cut(u.name, p.wd.css); audio.play('ult'); this.slow = 0.3; this.slowT = 0.4; this.shake(0.4); this.fx.decal(3, p.x, p.z, 3.2, 0.9, p.wd.color, { i: 1.5 }); this.fx.burst(p.x, 0.6, p.z, 60, p.wd.color, { speed: 5, g: -3, life: 1, size: 0.12 }); this.boomLight(p.x, 1.5, p.z, p.wd.color, 80);
  },
  updateUlt(dt, mx, mz) { const p = this.p, u = p.ulti; while (p.ultN < u.E.length && u.E[p.ultN][0] <= p.t) u.E[p.ultN++][1](); const v = u.tick?.(p.t, dt, mx, mz); if (p.t >= u.D) { p.state = 'free'; p.y = 0; p.inv = 0.5; p.ulti = null; p.rig.stop(); p.yaw = Math.atan2(Math.sin(p.yaw), Math.cos(p.yaw)); } return v; },
  targets(R, arc = 9) { const p = this.p, f = (e) => Math.hypot(e.x - p.x, e.z - p.z) - (e === this.lock ? 6 : 0); return this.enemies.filter((e) => e.hp > 0 && !e.invul && Math.hypot(e.x - p.x, e.z - p.z) < R && this.los(p.x, p.z, e.x, e.z) && (arc > 4 || Math.abs(Math.atan2(Math.sin(Math.atan2(e.x - p.x, e.z - p.z) - p.yaw), Math.cos(Math.atan2(e.x - p.x, e.z - p.z) - p.yaw))) < arc)).sort((a, b) => f(a) - f(b)); },
  free(x, z) { const o = { x, z, r: 0.38 }; this.collide(o, 0, 0); return Math.hypot(o.x - x, o.z - z) < 0.02 && !this.d.solid(Math.floor(x / 2), Math.floor(z / 2)) && this.los(this.p.x, this.p.z, x, z); },
  spot(x, z) { const o = { x: this.p.x, z: this.p.z, r: 0.5 }; for (let i = 0; i < 8; i++) this.collide(o, (x - this.p.x) / 8, (z - this.p.z) / 8); return [o.x, o.z]; },
  ultHit(x, z, r, m, po, crit) { const p = this.p; let n = 0; for (const e of this.enemies) if (e.hp > 0 && Math.hypot(e.x - x, e.z - z) < r + e.r && this.los(x, z, e.x, e.z)) { this.damage(e, m, po, Math.atan2(e.x - p.x, e.z - p.z), true, { ult: true, crit }); n++; } if (n) this.hitstop(0.035); return n; },
  meteor(x, z, m, r, scale, po, T, ult) { const c = this.p.wd.color; this.fx.decal(3, x, z, r * 0.9, T + 0.1, c); this.addFall({ geo: rockGeo(), scale, x, z, y0: 12, y1: scale * 0.3, T, stay: 0.5, rot: [rand(0, 3), rand(0, 6), 0], c, land: () => { if (ult) this.ultHit(x, z, r, m, po); else this.areaHit(x, z, r, m, po, new Set()); this.blast(x, z, r * 1.15, c, ult && scale < 2 ? 18 : 40); this.shake(scale > 2 ? 1 : 0.25); } }); },
  // 하늘에서 떨어지거나 포물선으로 나는 큰 물체
  addFall(o) { const m = new THREE.Mesh(o.geo, this.mats.prop); m.scale.setScalar(o.scale ?? 1); m.castShadow = true; m.rotation.order = 'YXZ'; m.rotation.set(...(o.rot ?? [0, 0, 0])); m.visible = false; this.scene.add(m); this.falls.push({ ...o, m, t: 0 }); },
  updateFalls(dt) {
    for (let i = this.falls.length - 1; i >= 0; i--) { const f = this.falls[i], m = f.m; f.t += dt; const k = Math.min(1, f.t / f.T), a = f.t - f.T; m.visible = true;
      if (f.move) f.move(m, f.t, dt); else if (f.x0 != null) { m.position.set(lerp(f.x0, f.x, k), lerp(f.y0, f.y1, k) + Math.sin(k * Math.PI) * 2.6, lerp(f.z0, f.z, k)); if (k < 1) { m.rotation.x += dt * 7; m.rotation.z += dt * 4; } } else m.position.set(f.x, lerp(f.y0, f.y1, k * k) - Math.max(0, a - f.stay * 0.6) * (f.scale ?? 1) * 2.2, f.z);
      if (f.swing) m.rotation.x = f.swing * (1 - k ** 3.2); if (k < 1 && f.c && !f.move) this.fx.burst(m.position.x, m.position.y, m.position.z, 1, f.c, { speed: 1, life: 0.4, size: 0.25, g: 0 }); if (k >= 1 && !f.done) { f.done = true; f.land?.(); } if (a > f.stay) { m.removeFromParent(); this.falls.splice(i, 1); } }
  },
  // 정면 직선(길이 R, 반폭 w)
  laneHit(R, w, m, po, ult) { const p = this.p, c = p.wd.color, sx = dx(p.yaw), sz = dz(p.yaw); let L = 1; while (L < R && !this.d.solid(Math.floor((p.x + sx * L) / 2), Math.floor((p.z + sz * L) / 2))) L += 0.5; this.fx.bolt(p.x + sx, 1.25, p.z + sz, p.x + sx * L, 1.2, p.z + sz * L, c, 0.42); for (const e of this.enemies) { const ex = e.x - p.x, ez = e.z - p.z, a = ex * sx + ez * sz; if (e.hp > 0 && a > -0.3 && a < L + 0.5 && Math.abs(ex * sz - ez * sx) < w + e.r) this.damage(e, m, po, p.yaw, false, { ult }); } this.boomLight(p.x + sx * 3, 1.4, p.z + sz * 3, c, 45); },
  lashFx(R, o) { const p = this.p, c = p.wd.color; let x = p.x, z = p.z, y = 1.3; for (let i = 1; i <= 3; i++) { const t = i / 3, a = p.yaw + o + Math.sin(t * 5 + o * 4) * 0.22, X = p.x + dx(a) * R * t, Z = p.z + dz(a) * R * t, Y = 1.3 + Math.sin(t * 3) * 0.5 - t * 0.4; this.fx.bolt(x, y, z, X, Y, Z, c, 0.09); x = X; y = Y; z = Z; } },
  // 플레이어 능력치와 무관한 피해 (폭사체 폭발)
  raw(e, v) { if (e.hp <= 0 || e.invul) return; e.hp -= v; e.hit = 1; e.showT = 4; this.ui.dmg(e.x, (e.def.h ?? 1.15) + 0.7, e.z, v); if (e.state === 'idle') this.wake(e); if (e.hp <= 0) this.kill(e, e.yaw + Math.PI); },
};
