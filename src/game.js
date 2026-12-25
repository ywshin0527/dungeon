import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, rand, pick, wrap, TAU, smooth } from './util.js';
import { buildDungeon, chestGeo, N, TILE } from './dungeon.js';
import { Rig, clip } from './rig.js';
import { knight, skeletonModel, ghoulModel, cultistModel, weaponGeo } from './models.js';
import { Builder, P, mat, cyl, cone, torus } from './geo.js';
import { makeItem, rollRarity, baseStats, RARITY, AFFIX } from './items.js';
import { G, makeMat } from './materials.js';
import { audio } from './audio.js';
import { WEAPONS, wdef } from './weapons.js';

const V = new THREE.Vector3(), V2 = new THREE.Vector3();
const dirX = Math.sin, dirZ = Math.cos, HPI = Math.PI / 2;

// ── 적 정의 ──────────────────────────────────────────
const A = (pose, tw, ta, tr, dmg, reach, arc, o = {}) => ({ c: clip(pose, tw, ta, tr), dmg, reach, arc, ...o });
const FOES = {
  skel: { name: '해골 병사', hp: 92, spd: 3.0, r: 0.42, poise: 2.6, xp: 16, gold: 9, atks: [A('slashR', 0.55, 0.12, 0.6, 15, 2.2, 1.0, { step: 3 }), A('over', 0.72, 0.12, 0.75, 22, 2.4, 0.6, { step: 3.5 }), A('slashR', 0.5, 0.12, 0.2, 13, 2.2, 1.0, { step: 3, next: 3 }), A('slashL', 0.28, 0.12, 0.7, 14, 2.3, 1.0, { step: 3, hidden: true })] },
  archer: { name: '해골 궁수', hp: 62, spd: 2.7, r: 0.4, poise: 1.4, xp: 18, gold: 10, ranged: 11, atks: [A('bow', 0.95, 0.08, 0.8, 16, 15, 0.3, { shoot: 'arrow' })] },
  ghoul: { name: '구울', hp: 70, spd: 5.1, r: 0.42, poise: 1.6, xp: 17, gold: 8, atks: [A('claw', 0.42, 0.14, 0.75, 15, 1.9, 0.9, { step: 4 }), A('claw', 0.62, 0.3, 0.85, 19, 1.9, 0.8, { step: 13, from: 6 })] },
  cultist: { name: '심연 사제', hp: 76, spd: 2.3, r: 0.4, poise: 1.4, xp: 24, gold: 15, ranged: 9, atks: [A('cast', 0.85, 0.12, 1.0, 17, 14, 0.3, { shoot: 'orb' }), A('cast', 1.1, 0.12, 1.2, 24, 13, 0.3, { shoot: 'mine', cd: 6 })] },
  knight: { name: '타락한 기사', hp: 290, spd: 2.8, r: 0.55, poise: 8, xp: 60, gold: 38, elite: true, atks: [A('slashR', 0.62, 0.13, 0.25, 24, 2.7, 1.2, { step: 4, next: 3 }), A('over', 0.95, 0.12, 0.95, 38, 2.9, 0.7, { step: 5, slam: 2 }), A('thrust', 0.75, 0.2, 0.9, 30, 3, 0.45, { step: 10, from: 5.5 }), A('slashL', 0.38, 0.12, 0.85, 24, 2.8, 1.2, { step: 4, hidden: true })] },
};
const BOSS = { name: '', hp: 2500, spd: 3.3, r: 0.95, poise: 46, xp: 420, gold: 320, boss: true, atks: [
  A('slashR', 0.72, 0.15, 0.28, 27, 4.2, 1.35, { step: 5, next: 1 }), A('slashL', 0.42, 0.15, 0.95, 27, 4.2, 1.35, { step: 5, hidden: true, chain: 0.5 }),
  A('over', 1.05, 0.13, 1.1, 42, 4.4, 0.7, { step: 5, slam: 3.4, ring: true }), A('thrust', 0.95, 0.42, 1.0, 34, 3.4, 0.55, { step: 21, from: 11, line: true }),
  A('roar', 0.8, 0.3, 1.0, 26, 0, 0, { rain: 7, p2: true, from: 20 }), A('cast', 0.9, 0.15, 0.9, 20, 0, 0, { nova: 14, from: 20 })] };
const BOSS_NAME = ['잿불의 군주 카르둔', '서리왕 이스베인', '부패한 성기사 모르칸', '핏빛 폐왕 아즈렐'];

class Cape { // 버렛 적분 망토
  constructor(scene, color, w = 0.52, h = 1.12) {
    this.W = 7; this.H = 10; this.w = w; this.h = h; const g = (this.geo = new THREE.PlaneGeometry(w, h, this.W - 1, this.H - 1)); const n = this.W * this.H;
    this.mesh = new THREE.Mesh(g, makeMat('cloth', { color, side: THREE.DoubleSide, roughness: 0.92 })); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = true; scene.add(this.mesh);
    this.p = Array.from({ length: n }, () => new THREE.Vector3()); this.o = Array.from({ length: n }, () => new THREE.Vector3()); this.first = true; this.acc = 0; this.t = 0; g.attributes.position.setUsage(THREE.DynamicDrawUsage);
  }
  anchor(rig, i, out) { const u = i / (this.W - 1) * 2 - 1, k = rig.scaleK ?? 1; return out.set(u * 0.2 * k, 0.29 * k - Math.abs(u) * 0.02, (-0.165 + Math.abs(u) ** 2 * 0.075) * (rig.capeZ ?? 1)).applyMatrix4(rig.bone('chest').matrixWorld); }
  update(dt, rig, yaw) {
    const { W, H, p, o } = this, rest = this.h / (H - 1), S = rig.root.scale.x; this.t += dt; const bx = -dirX(yaw), bz = -dirZ(yaw);
    if (this.first) { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = p[y * W + x]; this.anchor(rig, x, q); q.y -= y * rest * S; q.x += bx * y * 0.02; q.z += bz * y * 0.02; o[y * W + x].copy(q); } this.first = false; }
    this.acc = Math.min(this.acc + dt, 0.05); const h = 1 / 90; const cols = [['hips', 0, 0.2], ['chest', 0.12, 0.215], ['knR', 0.1, 0.15], ['knL', 0.1, 0.15], ['knR', -0.15, 0.13], ['knL', -0.15, 0.13]].map(([b, dy, r]) => ({ c: new THREE.Vector3(0, dy, 0).applyMatrix4(rig.bone(b).matrixWorld), r: r * S * (rig.capeR ?? 1) }));
    while (this.acc >= h) {
      this.acc -= h; for (let x = 0; x < W; x++) { this.anchor(rig, x, p[x]); o[x].copy(p[x]); }
      for (let i = W; i < p.length; i++) { const a = p[i], b = o[i], vx = (a.x - b.x) * 0.965, vy = (a.y - b.y) * 0.965, vz = (a.z - b.z) * 0.965; b.copy(a); const wv = Math.sin(this.t * 2.3 + i * 0.35) * 0.9; a.x += vx + (bx * 0.8 + bz * wv * 0.4) * h * h; a.y += vy - 11 * h * h; a.z += vz + (bz * 0.8 - bx * wv * 0.4) * h * h; }
      for (let it = 0; it < 4; it++) {
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (y) this.link(i - W, i, rest * S, y === 1); if (x) this.link(i - 1, i, this.w * (0.76 + 0.5 * y / H) / (W - 1) * S, y === 0); }
        for (let i = W; i < p.length; i++) { const a = p[i]; for (const c of cols) { const dx = a.x - c.c.x, dy = a.y - c.c.y, dz = a.z - c.c.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d < c.r && d > 1e-4) { const k = c.r / d; a.set(c.c.x + dx * k, c.c.y + dy * k, c.c.z + dz * k); } } if (a.y < 0.04) a.y = 0.04; }
      }
    }
    const A2 = this.geo.attributes.position; for (let i = 0; i < p.length; i++) A2.setXYZ(i, p[i].x, p[i].y, p[i].z); A2.needsUpdate = true; this.geo.computeVertexNormals();
  }
  link(i, j, r, pin) { const a = this.p[i], b = this.p[j], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4, k = (d - r) / d * (pin ? 1 : 0.5); if (i < this.W && j < this.W) return; if (!pin) { a.x += dx * k; a.y += dy * k; a.z += dz * k; } b.x -= dx * k; b.y -= dy * k; b.z -= dz * k; }
  dispose() { this.geo.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}

const TIERS = [[0x8b8f98, 0x9a7238], [0xa3a8b2, 0xb98a3c], [0x7d93b8, 0xd4d8e2], [0x8a6fae, 0xd29a40], [0xb5764a, 0xffc05a]];

export class Game {
  constructor(scene, camera, fx, ui, mats, save) {
    Object.assign(this, { scene, camera, fx, ui, mats, save }); this.enemies = []; this.shots = []; this.loot = []; this.hazards = []; this.time = 0; this.slow = 1; this.slowT = 0; this.stopT = 0; this.trauma = 0;
    this.cam = { yaw: 0, pitch: 0.2, dist: 4.4, fov: 58, shy: 1.5 }; this.lock = null; this.keys = {}; this.press = {};
    this.lamp = new THREE.PointLight(0xffb27a, 5, 9, 1.7); this.flash = new THREE.PointLight(0xff8a40, 0, 12, 1.6); scene.add(this.lamp, this.flash);
    this.chest = chestGeo(); this.wcache = {};
    const b = new Builder(); b.add(cyl(0.014, 0.014, 0.75, 6), P.wood, { r: [Math.PI / 2, 0, 0] }); b.add(cone(0.03, 0.1, 5), P.steel, { p: [0, 0, 0.41], r: [Math.PI / 2, 0, 0] }); for (let i = 0; i < 3; i++) b.add(new THREE.BoxGeometry(0.09, 0.004, 0.14), P.red, { p: [0, 0, -0.32], r: [0, 0, i * 1.047] }); this.arrowGeo = b.build();
    b.add(cyl(0.13, 0.13, 0.03, 14), mat(0xe0a23c, 0.3, 1, 0.12, 0.4), { r: [Math.PI / 2, 0, 0] }); this.coinGeo = b.build();
    b.add(torus(0.17, 0.045, 8, 18), mat(0xffffff, 0.3, 0.6, 0.9, 0.2)); b.add(new THREE.OctahedronGeometry(0.11), mat(0xffffff, 0.2, 0.2, 2, 0.2)); this.gemGeo = b.build();
    this.lootMats = RARITY.map((r) => { const m = makeMat('prop'); m.color.set(r.color); return m; });
    this.makePlayer();
  }
  get p() { return this.player; }
  weapon(kind, glow, pw) { const k = `${kind}${glow}${pw}`; return (this.wcache[k] ??= weaponGeo(kind, glow, pw)); }
  addWeapon(rig, w, hand = 'haR') { const m = new THREE.Mesh(w.geo, this.mats.prop); m.castShadow = true; m.position.set(0, -0.055, 0); rig.bone(hand).add(m); m.userData.len = w.len; return m; }
  stats() {
    const s = this.save, r = { atk: 6 + s.lvl * 2, def: s.lvl, hp: 104 + s.lvl * 11, crit: 6, cdmg: 60, aspd: 0, leech: 0, cdr: 0, gold: 0 };
    for (const k in s.eq) { const it = s.eq[k]; if (!it) continue; const b = baseStats(it); r.atk += b.atk; r.def += b.def; r.hp += b.hp; for (const [a, v] of it.af) r[a === 'dr' ? 'def' : a] += v; } r.crit = Math.min(75, r.crit); r.aspd = Math.min(45, r.aspd); r.cdr = Math.min(45, r.cdr); r.leech = Math.min(9, r.leech); return r;
  }
  makePlayer() {
    this.player = { x: 0, z: 0, y: 0, yaw: 0, vx: 0, vz: 0, r: 0.38, hp: 1, st: 100, stT: 0, state: 'free', t: 0, combo: 0, queued: null, cdQ: 0, cdR: 0, inv: 0, step: 0, drinkT: 0, hitSet: new Set(), dead: false };
    this.dress(true); this.player.hp = this.p.s.hp;
  }
  dress(force) { // 장비에 맞춰 외형 갱신
    const p = this.p, s = this.save, a = s.eq.armor, w = s.eq.weapon, look = `${a?.rarity ?? -1}|${w?.kind}|${w?.rarity}|${w?.plus}`; const old = p.s; p.s = this.stats(); if (old) p.hp = clamp(p.hp * (p.s.hp / old.hp), 1, p.s.hp);
    if (look === p.look && !force) return; p.look = look; const pos = p.rig?.root.position.clone(); if (p.rig) { p.rig.dispose(); p.cape.dispose(); this.fx.dropTrail(p.trail); if (p.trail2) this.fx.dropTrail(p.trail2); }
    const t = clamp(a?.rarity ?? 0, 0, 4), [m, tr] = TIERS[t], wd = (p.wd = wdef(w)), gl = wd.color;
    p.rig = knight('hero' + t, { bulk: 1.1, main: mat(m, 0.36, 0.88), trim: mat(tr, 0.32, 1), under: mat(0x1b1819, 0.75, 0.25), cloth: P.red, glow: mat(0xff7a28, 0.5, 0, 2.5, 0), plume: mat(0x9a1616, 0.9), eyes: mat(0xffa040, 0.5, 0, 1.8, 0), fur: mat(0x3d2c20, 0.95), wings: t >= 2 });
    p.rig.style = { stance: 0.3, guard: wd.guard }; this.scene.add(p.rig.root); if (pos) p.rig.root.position.copy(pos); const W = this.weapon(w?.kind ?? 'sword', gl, Math.min(5, (w?.plus ?? 0) * 0.35)); p.wep = this.addWeapon(p.rig, W); p.wep2 = p.trail2 = null; if (w?.kind === 'dual') { p.wep2 = this.addWeapon(p.rig, W, 'haL'); p.trail2 = this.fx.trail(gl); } p.combo = 0; p.cape = new Cape(this.scene, 0x7c1212); p.trail = this.fx.trail(gl);
  }
  // ── 층 불러오기 ────────────────────────────
  load(floor) {
    this.clear(); const d = (this.d = buildDungeon(floor, this.mats)); this.floor = floor; this.scene.add(d.group); G.uLM.value = d.lm; G.uLD.value = d.ld; G.uWorld.value = N * TILE; G.uFogC.value.set(d.theme.fog); this.fx.setLevel(d); this.sun?.color.set(d.theme.sun);
    this.seen = new Uint8Array(N * N); this.flow = new Int16Array(N * N).fill(-1); this.flowT = -1; this.barrier = null; this.boss = null; this.bossDead = false; this.portal = null; this.kills = 0;
    const p = this.p, s = d.start; Object.assign(p, { x: s.wx, z: s.wz + 3, yaw: Math.PI, vx: 0, vz: 0, state: 'free', dead: false, st: 100, hp: p.s.hp, inv: 0, cdQ: 0, cdR: 0, y: 0, rageT: 0, counterT: 0, thrown: false }); p.wep.visible = true; const b = s.links[0]; p.yaw = Math.atan2(b.wx - p.x, b.wz - p.z); this.cam.yaw = p.yaw; this.cam.pitch = 0.18; p.cape.first = true; p.rig.tumble(0); p.rig.stop(); this.lock = null;
    d.colliders.push(...[]);
    for (const it of d.interact) if (it.type === 'chest') { const g = new THREE.Group(), base = new THREE.Mesh(this.chest.base, this.mats.prop), lid = new THREE.Mesh(this.chest.lid, this.mats.prop); lid.position.set(0, 0.48, -0.32); base.castShadow = lid.castShadow = true; g.add(base, lid); g.position.set(it.x, it.rare ? 0.1 : 0, it.z); g.rotation.y = it.ry; d.group.add(g); it.lid = lid; it.g = g; }
    d.interact.push({ type: 'anvil', x: s.wx - 3.4, z: s.wz, r: 2.2, label: '모루에서 장비 강화하기', keep: true });
    for (const r of d.rooms) {
      if (r.type === 'boss' || r.type === 'start') continue; const n = r.type === 'treasure' ? 2 : r.type === 'shrine' ? 3 : 3 + Math.min(3, Math.floor(floor / 2)) + (r.w > 9 ? 1 : 0), pool = floor === 1 ? ['skel', 'skel', 'ghoul', 'archer'] : ['skel', 'skel', 'ghoul', 'ghoul', 'archer', 'cultist'];
      const list = r.type === 'treasure' ? ['knight', floor > 1 ? 'cultist' : 'skel'] : Array.from({ length: n }, () => pick(pool)); if (r.type === 'combat' && r.depth >= 2) list[0] = 'knight';
      for (const k of list) for (let t = 0; t < 40; t++) { const x = (r.x + rand(1, r.w - 1)) * TILE, z = (r.y + rand(1, r.h - 1)) * TILE; if (d.colliders.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + 0.7) && this.enemies.every((e) => Math.hypot(e.x - x, e.z - z) > 1.4)) { this.spawn(k, x, z, r); break; } }
    }
    const be = this.spawn('boss', d.boss.wx, d.boss.wz - 6, d.boss); be.yaw = 0; this.ui.floor(floor, d.theme.name);
  }
  clear() { for (const e of this.enemies) this.removeEnemy(e); this.enemies = []; for (const l of this.loot) l.m.removeFromParent(); this.loot = []; for (const s of this.shots) this.killShot(s); this.shots = []; this.hazards = []; this.fx.clear(); if (this.d) { this.d.group.removeFromParent(); this.d.dispose(); this.d = null; } this.barrierMesh?.removeFromParent(); this.ui.boss(null); audio.boss = false; }
  spawn(kind, x, z, room, awake = false) {
    const def = kind === 'boss' ? BOSS : FOES[kind], f = this.floor, th = (f - 1) % 4; let rig, wk = null; const gl = this.d.theme.torch;
    if (kind === 'skel' || kind === 'archer') { rig = skeletonModel(kind); wk = kind === 'skel' ? 'rusty' : 'bow'; } else if (kind === 'ghoul') rig = ghoulModel(); else if (kind === 'cultist') rig = cultistModel();
    else if (kind === 'knight') { rig = knight('fallen', { main: mat(0x4a484f, 0.45, 0.85), trim: mat(0x5c2320, 0.45, 0.8), under: P.black, cloth: P.redDark, glow: mat(0xff3414, 0.5, 0, 3, 0), eyes: mat(0xff3414, 0.5, 0, 6, 0), bulk: 1.12, spikes: true, horns: true, hornMat: P.darkIron }); rig.root.scale.setScalar(1.16); rig.style = { lean: 0.12, stance: 0.4 }; wk = 'axe'; }
    else { const mains = [0x453c3e, 0x435a72, 0x4a5036, 0x5a2329], trims = [0x7a4a22, 0x8fa9c4, 0x77702f, 0xa8772c], c = new THREE.Color(gl).getHex(); rig = knight('boss' + th, { main: mat(mains[th], 0.45, 0.9), trim: mat(trims[th], 0.35, 1), under: P.black, cloth: mat(this.d.theme.banner, 0.95), glow: mat(c, 0.5, 0, 4, 0), eyes: mat(c, 0.5, 0, 8, 0), bulk: 1.28, spikes: true, horns: true, crown: true, cracks: true, def: { shW: 0.27 } }); rig.root.scale.setScalar(1.85); rig.style = { lean: 0.1, stance: 0.45, guard: [[-0.3, -0.3, -0.35], [-0.7, 0, 0], [0.75, 0, 0], [-0.3, 0.2, 0.4], [-0.9, -0.3, 0], [0, 0, 0]], runArms: 0.2 }; wk = 'great'; rig.capeR = 1.15; rig.capeZ = 1.3; rig.scaleK = 1.2; }
    this.scene.add(rig.root); const hp = Math.round(def.hp * 1.36 ** (f - 1)); const e = { kind, def, rig, x, z, yaw: rand(0, TAU), vx: 0, vz: 0, r: def.r, hp, max: hp, poise: def.poise, state: awake ? 'chase' : 'idle', t: 0, cd: rand(0.4, 1.4), room, hit: 0, side: Math.random() < 0.5 ? -1 : 1, sideT: 0, cds: {}, home: [x, z], dm: 1.62 * 1.2 ** (f - 1) };
    if (wk) e.wep = this.addWeapon(rig, this.weapon(wk, kind === 'boss' ? gl : 0xff3414, kind === 'boss' ? 2 : 0), wk === 'bow' ? 'haL' : 'haR'); if (kind === 'boss') { this.boss = e; e.name = BOSS_NAME[th]; e.cape = new Cape(this.scene, this.d.theme.banner, 0.74, 2.0 / 1.85); }
    if (['skel', 'knight', 'boss'].includes(kind)) e.trail = this.fx.trail(kind === 'skel' ? 0x5a7ca8 : gl); this.enemies.push(e); this.poseEnemy(e); return e;
  }
  removeEnemy(e) { if (e.trail) this.fx.dropTrail(e.trail); e.cape?.dispose(); e.rig.dispose(); }

  // ── 이동과 충돌 ────────────────────────────
  collide(o, dx, dz) {
    o.x += dx; o.z += dz; const d = this.d, r = o.r;
    for (let it = 0; it < 2; it++) {
      const tx = Math.floor(o.x / TILE), tz = Math.floor(o.z / TILE);
      for (let y = tz - 1; y <= tz + 1; y++) for (let x = tx - 1; x <= tx + 1; x++) if (d.solid(x, y)) { const nx = clamp(o.x, x * TILE, (x + 1) * TILE), nz = clamp(o.z, y * TILE, (y + 1) * TILE), ex = o.x - nx, ez = o.z - nz, q = ex * ex + ez * ez, rr = r + 0.12; if (q < rr * rr && q > 1e-8) { const l = Math.sqrt(q), k = (rr - l) / l; o.x += ex * k; o.z += ez * k; } }
      for (const c of d.colliders) { const ex = o.x - c.x, ez = o.z - c.z, q = ex * ex + ez * ez, rr = r + c.r; if (q < rr * rr && q > 1e-8) { const l = Math.sqrt(q), k = (rr - l) / l; o.x += ex * k; o.z += ez * k; } }
    }
    if (this.barrier) { const b = this.d.boss, m = r + 0.15; o.x = clamp(o.x, b.x * TILE + m, (b.x + b.w) * TILE - m); o.z = clamp(o.z, b.y * TILE + m, (b.y + b.h) * TILE - m); }
  }
  los(x0, z0, x1, z1) { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(l / 0.5); for (let i = 1; i < n; i++) { const t = i / n; if (this.d.solid(Math.floor((x0 + (x1 - x0) * t) / TILE), Math.floor((z0 + (z1 - z0) * t) / TILE))) return false; } return true; }
  updateFlow() {
    const p = this.p, c = Math.floor(p.z / TILE) * N + Math.floor(p.x / TILE); if (c === this.flowT) return; this.flowT = c; const f = this.flow.fill(-1), q = [c]; f[c] = 0; for (let i = 0; i < q.length; i++) { const k = q[i]; if (f[k] > 40) break; for (const o of [1, -1, N, -N]) { const n = k + o; if (f[n] < 0 && this.d.grid[n]) { f[n] = f[k] + 1; q.push(n); } } }
    const px = c % N, pz = (c / N) | 0; for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) { const a = px + x, b = pz + y; if (a >= 0 && b >= 0 && a < N && b < N && this.d.grid[b * N + a] && x * x + y * y < 40) this.seen[b * N + a] = 1; }
    const id = this.d.rid[c]; if (id >= 0) { const r = this.d.rooms[id]; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) this.seen[y * N + x] = 1; }
  }
  steer(e) { // 시야가 막히면 흐름장을 따라 이동
    const p = this.p; if (this.los(e.x, e.z, p.x, p.z)) return Math.atan2(p.x - e.x, p.z - e.z); const tx = Math.floor(e.x / TILE), tz = Math.floor(e.z / TILE); let b = null, bv = 1e9;
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const v = this.flow[(tz + z) * N + tx + x]; if (v < 0 || (x && z && (this.flow[tz * N + tx + x] < 0 || this.flow[(tz + z) * N + tx] < 0))) continue; const c = v + (x && z ? 0.4 : 0); if (c < bv) { bv = c; b = [x, z]; } } return b ? Math.atan2((tx + b[0] + 0.5) * TILE - e.x, (tz + b[1] + 0.5) * TILE - e.z) : e.yaw;
  }
  shake(a) { this.trauma = Math.min(1, this.trauma + a); } hitstop(t) { this.stopT = Math.max(this.stopT, t); }
  boomLight(x, y, z, c, i) { this.flash.position.set(x, y, z); this.flash.color.set(c); this.flash.intensity = i; }

  // ── 플레이어 ───────────────────────────────
  updatePlayer(dt) {
    const p = this.p, k = this.keys, pr = this.press, rig = p.rig, s = p.s; p.t += dt; p.inv = Math.max(0, p.inv - dt); p.cdQ = Math.max(0, p.cdQ - dt); p.cdR = Math.max(0, p.cdR - dt); p.stT -= dt; p.counterT = Math.max(0, (p.counterT ?? 0) - dt); if (p.rageT > 0) { p.rageT -= dt; if (Math.random() < 0.5) this.fx.burst(p.x, rand(0.4, 1.7), p.z, 1, 0xff2a2a, { sp: 5, speed: 0.6, g: -2.5, life: 0.7, size: 0.1 }); } if (p.healLeft > 0) { const h = Math.min(p.healLeft, s.hp * 0.7 * dt); p.healLeft -= h; p.hp = Math.min(s.hp, p.hp + h); }
    if (p.dead) { p.vx = damp(p.vx, 0, 6, dt); p.vz = damp(p.vz, 0, 6, dt); rig.update(dt, 0, 0); rig.tumble(-Math.PI / 2 * smooth(p.t / 0.8), 0.14); this.collide(p, p.vx * dt, p.vz * dt); this.placePlayer(dt); return; }
    const cy = this.cam.yaw; let ix = (k.KeyA || k.ArrowLeft ? 1 : 0) - (k.KeyD || k.ArrowRight ? 1 : 0), iz = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0); const il = Math.hypot(ix, iz); let mx = 0, mz = 0; if (il) { ix /= il; iz /= il; mx = dirX(cy) * iz + dirZ(cy) * ix; mz = dirZ(cy) * iz - dirX(cy) * ix; }
    if (this.lock && (this.lock.hp <= 0 || Math.hypot(this.lock.x - p.x, this.lock.z - p.z) > 20)) { this.lock = null; if (p.wasLock) this.findLock(); } p.wasLock = !!this.lock; const L = this.lock;
    const sprint = k.ShiftLeft && il && p.st > 0 && p.state === 'free'; if (sprint) { p.st -= 11 * dt; p.stT = 0.4; } if (p.stT <= 0) p.st = Math.min(100, p.st + 36 * dt); if (p.st <= 0) p.st = 0;
    // 입력 예약: 동작이 끝나기 직전 입력도 이어서 처리
    if (pr.roll) p.queued = ['roll', 0.28]; else if (pr.q) p.queued = ['q', 0.3]; else if (pr.r) p.queued = ['r', 0.3]; else if (pr.heavy) p.queued = ['heavy', 0.35]; else if (pr.atk) p.queued = ['atk', 0.35]; if (p.queued && (p.queued[1] -= dt) <= 0) p.queued = null; if (k.atkHold && !p.queued && p.state === 'free') p.queued = ['atk', 0.1];
    if (pr.potion && this.save.potions > 0 && p.drinkT <= 0 && p.state !== 'roll' && p.hp < s.hp) { this.save.potions--; p.drinkT = 0.75; rig.play(clip('drink', 0.25, 0.3, 0.25)); } if (p.drinkT > 0) { const b = p.drinkT; p.drinkT -= dt; if (b > 0.35 && p.drinkT <= 0.35) { p.healLeft = s.hp * 0.42; audio.play('heal'); this.ui.heal = 1; this.fx.burst(p.x, 1, p.z, 24, 0x37d98a, { speed: 1.6, g: -2, life: 1, size: 0.09 }); } }
    let tx = 0, tz = 0, acc = 14; const spd = (sprint ? 6.7 : 4.5) * (p.drinkT > 0 ? 0.45 : 1);
    if (p.state === 'free') { tx = mx * spd; tz = mz * spd; if (L && !sprint) p.yaw = dampAngle(p.yaw, Math.atan2(L.x - p.x, L.z - p.z), 14, dt); else if (il) p.yaw = dampAngle(p.yaw, Math.atan2(mx, mz), 13, dt); this.tryAction(mx, mz, il); }
    else if (p.state === 'attack') this.updateAttack(dt, mx, mz, il);
    else if (p.state === 'roll') { const t = p.t / 0.52; const v = t < 0.75 ? lerp(10.5, 6, t) : 3; tx = dirX(p.yaw) * v; tz = dirZ(p.yaw) * v; acc = 40; rig.tuck = t < 0.72 ? smooth(t * 7) : 1 - smooth((t - 0.72) * 4); rig.tumble(TAU * smooth(t * 1.12), 0.52); if (p.t > 0.52) { p.state = 'free'; rig.tuck = 0; rig.tumble(0); } else if (p.t > 0.4 && p.queued && p.queued[0] !== 'roll') { rig.tuck = 0; rig.tumble(0); p.state = 'free'; } }
    else if (p.state === 'spin') { const t = p.t; tx = mx * 3.6; tz = mz * 3.6; p.yaw += dt * -TAU * 2.6; this.weaponTrail(p); if (Math.floor(t / 0.2) !== p.tick) { p.tick = Math.floor(t / 0.2); p.hitSet.clear(); audio.play('swing'); this.fx.decal(1, p.x, p.z, 3.3, 0.3, 0xff7a28, { i: 0.7 }); this.playerHit({ dmg: 0.95, reach: 3.3, arc: 3.2, poise: 1.3, skill: true }); } if (t > 0.82) { p.state = 'free'; p.yaw = wrap(p.yaw); } }
    else if (p.state === 'leap') { const t = p.t / p.leapD; tx = p.lx / p.leapD; tz = p.lz / p.leapD; acc = 60; p.y = Math.sin(Math.min(1, t) * Math.PI) * 2.1; if (t > 0.55) this.weaponTrail(p); if (t >= 1) { p.y = 0; p.state = 'free'; p.vx = p.vz = 0; p.inv = 0.25; const x = p.x + dirX(p.yaw), z = p.z + dirZ(p.yaw); p.hitSet.clear(); this.areaHit(x, z, 4.2, 3.3, 9); this.blast(x, z, 4.4, p.wd.color, 60); this.shake(0.8); } }
    else if (p.state === 'dash') { tx = dirX(p.yaw) * p.dashV; tz = dirZ(p.yaw) * p.dashV; acc = 80; this.weaponTrail(p); this.fx.burst(p.x, rand(0.3, 1.6), p.z, 2, p.wd.color, { speed: 0.8, g: 0, life: 0.5, size: 0.16 }); for (const e of this.enemies) if (e.hp > 0 && !p.hitSet.has(e) && Math.hypot(e.x - p.x, e.z - p.z) < e.r + p.dashR) { p.hitSet.add(e); this.damage(e, p.dashDmg, 3.5, p.yaw, p.dashPush, { crit: p.wd === WEAPONS.dual }); this.hitstop(0.04); this.shake(0.2); } if (p.t > p.dashD) { p.state = 'free'; p.vx *= 0.25; p.vz *= 0.25; p.inv = 0.18; } }
    else if (p.state === 'hurt') { acc = 6; if (p.t > 0.34) p.state = 'free'; else if (p.t > 0.16 && p.queued?.[0] === 'roll') { p.state = 'free'; this.tryAction(mx, mz, il); } }
    if (p.lungeT > 0) { p.lungeT -= dt; tx += dirX(p.yaw) * p.lunge; tz += dirZ(p.yaw) * p.lunge; acc = 30; }
    p.vx = damp(p.vx, tx, acc, dt); p.vz = damp(p.vz, tz, acc, dt); this.collide(p, p.vx * dt, p.vz * dt);
    const fx = dirX(p.yaw), fz = dirZ(p.yaw), vf = p.vx * fx + p.vz * fz, vs = p.vx * fz - p.vz * fx, sp = Math.hypot(vf, vs); const spin = p.state === 'spin';
    rig.update(dt * (p.state === 'attack' ? 1 + s.aspd / 100 : 1), p.state === 'roll' || spin ? 0 : vf, p.state === 'roll' || spin ? 0 : vs);
    if (sp > 1 && p.state === 'free') { p.step += sp * dt; if (p.step > 1.75) { p.step = 0; audio.play('step'); if (sp > 5.5) this.fx.burst(p.x, 0.06, p.z, 4, 0x6a5a48, { speed: 1, life: 0.5, g: 1, size: 0.14 }); } } this.placePlayer(dt);
  }
  placePlayer(dt) { const p = this.p, r = p.rig.root; r.position.set(p.x, p.y ?? 0, p.z); r.rotation.y = p.yaw; r.updateMatrixWorld(true); p.cape.update(dt, p.rig, p.yaw); p.hit = damp(p.hit ?? 0, 0, 9, dt); p.rig.mat.userData.u.uHit.value = p.hit * 0.35; this.lamp.position.set(p.x - dirX(p.yaw) * 0.6, 2.4, p.z - dirZ(p.yaw) * 0.6); }
  tryAction(mx, mz, il) {
    const p = this.p, q = p.queued?.[0]; if (!q || p.drinkT > 0.35) return; const face = () => { const t = this.aim(mx, mz, il); if (t != null) p.yaw = t; };
    if (q === 'roll') { if (p.st < 8) return; p.st -= 21; p.stT = 0.55; p.queued = null; p.state = 'roll'; p.t = 0; p.inv = 0.36; p.dodged = false; p.yaw = il ? Math.atan2(mx, mz) : p.yaw; p.combo = 0; p.rig.stop(); p.lungeT = 0; audio.play('roll'); this.fx.burst(p.x, 0.1, p.z, 9, 0x6a5a48, { speed: 1.8, life: 0.6, g: 1, size: 0.18 }); }
    else if (q === 'q' || q === 'r') { const k = q === 'q' ? 'cdQ' : 'cdR', S = p.wd[q]; p.queued = null; if (p[k] > 0 || p.thrown) return; p[k] = S.cd * (1 - p.s.cdr / 100); face(); this.skill(S.id); }
    else if (p.st > 2) { face(); const h = q === 'heavy', a = h ? p.wd.heavy : p.wd.combo[p.combo % p.wd.combo.length]; if (p.thrown) return; p.combo = h ? 0 : p.combo + 1; p.queued = null; this.beginAttack(a); }
  }
  beginAttack(a) { const p = this.p; p.state = 'attack'; p.t = 0; p.at = a; p.at0 = 0; p.st -= a.cost; p.stT = 0.6; p.struck = false; p.hitSet.clear(); p.rig.tuck = 0; p.rig.tumble(0); p.rig.play(a.c); }
  aim(mx, mz, il) { const p = this.p; if (this.lock) return Math.atan2(this.lock.x - p.x, this.lock.z - p.z); const w = il ? Math.atan2(mx, mz) : this.cam.yaw; let b = null, bs = 9; for (const e of this.enemies) { if (e.hp <= 0) continue; const d = Math.hypot(e.x - p.x, e.z - p.z) - e.r; if (d > 4) continue; const a = Math.atan2(e.x - p.x, e.z - p.z), o = Math.abs(wrap(a - w)); if (o > 1.25 && d > 1.2) continue; const sc = d * 0.5 + o; if (sc < bs) { bs = sc; b = a; } } return b ?? w; }
  updateAttack(dt, mx, mz, il) {
    const p = this.p, a = p.at, c = a.c; p.at0 += dt * (1 + p.s.aspd / 100); const t = p.at0; if (t > c.tw * 0.6 && t < c.tw + c.ta + 0.07) this.weaponTrail(p);
    if (!p.struck && t >= c.tw + c.ta * 0.35) { p.struck = true; p.lunge = a.step; p.lungeT = 0.11; audio.play(a.big ? 'heavy' : 'swing'); this.playerHit(a);
      if (a.slam) { const d = Math.min(2.4, a.reach * 0.62), x = p.x + dirX(p.yaw) * d, z = p.z + dirZ(p.yaw) * d; this.areaHit(x, z, a.slam, a.dmg * 0.8, a.poise); this.blast(x, z, a.slam * 1.2, p.wd.color, 34); this.shake(0.35); } a.act?.(); }
    const end = c.tw + c.ta; if (p.queued && ((p.queued[0] === 'roll' && (t < c.tw * 0.75 || t > end)) || t > end + (a.big ? 0.16 : 0.07))) { p.state = 'free'; this.tryAction(mx, mz, il); return; } if (t > end + c.tr * 0.75 || (t > end + 0.2 && il && !a.big)) { p.state = 'free'; p.combo = p.queued ? p.combo : 0; if (il) p.rig.stop(); }
  }
  weaponTrail(o) { if (!o.trail || !o.wep) return; if (o.trail2) { o.rig.root.updateMatrixWorld(true); o.trail2.push(o.wep2.localToWorld(V.set(0, 0, 0.2)), o.wep2.localToWorld(V2.set(0, 0, o.wep2.userData.len))); } o.rig.root.updateMatrixWorld(true); o.trail.push(o.wep.localToWorld(V.set(0, 0, Math.max(0.3, o.wep.userData.len * 0.5))), o.wep.localToWorld(V2.set(0, 0, o.wep.userData.len))); }
  // ── 무기 기술 ─────────────────────────────
  steady() { const p = this.p; return p.wd === WEAPONS.great && p.state === 'attack'; }
  blast(x, z, r, c, n = 26) { this.fx.decal(1, x, z, r, 0.5, c); this.fx.burst(x, 0.12, z, n, c, { speed: r * 1.9, life: 0.65 }); this.fx.burst(x, 0.15, z, 10, 0x6a5a48, { speed: 2.6, life: 0.9, size: 0.26, g: 2 }); audio.play('boom'); this.boomLight(x, 1.1, z, c, 45); }
  areaHit(x, z, r, dmg, poise, set = this.p.hitSet) { const p = this.p; let n = 0; for (const e of this.enemies) if (e.hp > 0 && !set.has(e) && Math.hypot(e.x - x, e.z - z) < r + e.r && this.los(x, z, e.x, e.z)) { set.add(e); this.damage(e, dmg, poise, Math.atan2(e.x - p.x, e.z - p.z), true); n++; } if (n) this.hitstop(0.08); return n; }
  skill(id) {
    const p = this.p, c = p.wd.color, cast = (pose, tw, act, o = {}) => this.beginAttack({ c: clip(pose, tw, 0.12, 0.4), dmg: 0, reach: 0, arc: 0, step: 0, cost: 0, poise: 0, big: true, ...o, act });
    if (id === 'spin') { p.state = 'spin'; p.t = 0; p.tick = -1; p.inv = 0.25; p.rig.play(clip('spin', 0.06, 0.7, 0.25)); }
    else if (id === 'wave') cast('slashR', 0.26, () => { const m = this.fx.orb(0xff6a1a, 2.7, true); if (!m) return; m.rotation.set(-0.85, 0, 0); m.rotation.order = 'YXZ'; m.rotation.y = p.yaw + Math.PI; this.shots.push({ m, wave: true, own: true, x: p.x, z: p.z, y: 0.95, yaw: p.yaw, v: 15, life: 0.85, r: 1.5, dmg: 2.3, poise: 3, hits: new Set(), c }); audio.play('fire'); this.boomLight(p.x, 1.2, p.z, c, 40); }, { dmg: 1.2, reach: 2.8, arc: 1.3, step: 2, poise: 2 });
    else if (id === 'fissure') cast('over', 0.34, () => { const yaw = p.yaw, x = p.x, z = p.z, hit = new Set(); for (let i = 0; i < 7; i++) { const d = 1.8 + i * 1.55, hx = x + dirX(yaw) * d, hz = z + dirZ(yaw) * d; if (!this.los(x, z, hx, hz)) break; this.hazards.push({ own: hit, x: hx, z: hz, r: 1.6, t: i * 0.075, dmg: 2.4, poise: 5, c }); } this.shake(0.5); });
    else if (id === 'leap') { const f = this.near2(8.5), d = f ? clamp(Math.hypot(f.x - p.x, f.z - p.z) - 1.3, 0.5, 7) : 4.5; if (f) p.yaw = Math.atan2(f.x - p.x, f.z - p.z); p.state = 'leap'; p.t = 0; p.leapD = 0.62; p.lx = dirX(p.yaw) * d; p.lz = dirZ(p.yaw) * d; p.rig.play(clip('over', 0.46, 0.14, 0.4)); audio.play('heavy'); this.fx.burst(p.x, 0.1, p.z, 16, 0x6a5a48, { speed: 3, size: 0.2 }); }
    else if (id === 'dash') this.dash(0.2, 30, 0.9, 2.5, false);
    else if (id === 'charge') { this.dash(0.36, 21, 1.15, 2.6, true); p.rig.play(clip('jab', 0.04, 0.05, 0.6)); }
    else if (id === 'knives') cast('cross', 0.16, () => { for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(this.weapon('dual', c, 1).geo, this.mats.prop); m.scale.setScalar(0.8); this.scene.add(m); this.shots.push({ m, arrow: true, own: true, x: p.x, z: p.z, y: 1.2, yaw: p.yaw + (i - 4) * 0.13, v: 22, life: 0.55, r: 0.45, dmg: 0.95, poise: 0.8, hits: new Set(), c }); } audio.play('bow'); audio.play('swing'); });
    else if (id === 'throw') cast('toss', 0.2, () => { const m = new THREE.Mesh(p.wep.geometry, this.mats.prop); m.castShadow = true; this.scene.add(m); p.thrown = true; p.wep.visible = false; this.shots.push({ m, arrow: true, own: true, boom: true, x: p.x, z: p.z, y: 1.15, yaw: p.yaw, v: 19, life: 2.4, out: 0.5, r: 0.85, dmg: 1.5, poise: 2, hits: new Set(), c }); audio.play('heavy'); });
    else if (id === 'rage') { p.rageT = 7; p.rig.play(clip('roar', 0.18, 0.2, 0.3)); audio.play('roar'); this.blast(p.x, p.z, 3.6, c, 40); this.shake(0.4); p.hitSet.clear(); this.areaHit(p.x, p.z, 3.4, 0.6, 3); }
    else if (id === 'bolt') cast('toss', 0.24, () => { let x = p.x, z = p.z, y = 1.3; const hit = new Set(); let e = this.near2(14, 0.7); if (!e) { const X = x + dirX(p.yaw) * 10, Z = z + dirZ(p.yaw) * 10; this.fx.bolt(x, y, z, X, 0.3, Z, c); } for (let i = 0; e && i < 5; i++) { this.fx.bolt(x, y, z, e.x, 1.2, e.z, c); if (i === 0) this.fx.bolt(x, y, z, e.x, 1.2, e.z, 0xbfe4ff, 0.07); hit.add(e); x = e.x; z = e.z; y = 1.2; const q = e; this.damage(q, 2.6 * 0.86 ** i, 2.5, p.yaw, true); this.boomLight(x, 1.4, z, c, 50); e = null; let b = 6.5; for (const o of this.enemies) { const d = Math.hypot(o.x - x, o.z - z); if (o.hp > 0 && !hit.has(o) && d < b && this.los(x, z, o.x, o.z)) { b = d; e = o; } } } audio.play('crit'); audio.play('fire'); this.shake(0.4); this.hitstop(0.05); });
    else if (id === 'quake') cast('over', 0.36, () => { p.hitSet.clear(); this.blast(p.x, p.z, 5.4, c, 60); this.fx.decal(1, p.x, p.z, 3.4, 0.35, c); this.areaHit(p.x, p.z, 5, 1.9, 9); this.shake(0.8); });
    else if (id === 'storm') cast('cast', 0.3, () => { for (let i = 0; i < 7; i++) this.hazards.push({ t: i * 0.16, later: () => { const L = this.enemies.filter((e) => e.hp > 0 && Math.hypot(e.x - p.x, e.z - p.z) < 10 && this.los(p.x, p.z, e.x, e.z)), e = L.length ? L[i % L.length] : null, x = e ? e.x : p.x + rand(-4, 4), z = e ? e.z : p.z + rand(-4, 4); this.fx.bolt(x + rand(-0.6, 0.6), 6.2, z, x, 0.1, z, c, 0.24); this.areaHit(x, z, 1.3, 1.05, 2.4, new Set()); this.blast(x, z, 1.8, c, 16); this.shake(0.22); } }); });
  }
  dash(d, v, r, dmg, push) { const p = this.p; p.state = 'dash'; p.t = 0; p.dashD = d; p.dashV = v; p.dashR = r; p.dashDmg = dmg; p.dashPush = push; p.hitSet.clear(); if (!push) p.rig.play(clip('cross', 0.05, 0.12, 0.2)); audio.play('heavy'); audio.play('dodge'); this.fx.decal(1, p.x, p.z, 1.6, 0.3, p.wd.color); }
  near2(R, arc = 9) { const p = this.p; if (this.lock) return this.lock; let b = null, bs = 1e9; for (const e of this.enemies) { const d = Math.hypot(e.x - p.x, e.z - p.z); if (e.hp <= 0 || d > R || !this.los(p.x, p.z, e.x, e.z)) continue; const a = Math.abs(wrap(Math.atan2(e.x - p.x, e.z - p.z) - p.yaw)); if (a > arc) continue; if (d + a * 3 < bs) { bs = d + a * 3; b = e; } } return b; }
  playerHit(a) { const p = this.p; let any = 0; if (!a.dmg) return 0; for (const e of this.enemies) { if (e.hp <= 0 || p.hitSet.has(e)) continue; const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz); if (d - e.r > a.reach || (d > 0.9 + e.r && Math.abs(wrap(Math.atan2(dx, dz) - p.yaw)) > a.arc)) continue; if (!this.los(p.x, p.z, e.x, e.z)) continue; p.hitSet.add(e); this.damage(e, a.dmg, a.poise, p.yaw, a.big, { tip: !a.skill && p.wd === WEAPONS.spear && d - e.r > 1.5, bleed: a.bleed }); any++; } if (any) { this.hitstop(a.big ? 0.09 : 0.045); this.shake(a.big ? 0.3 : 0.14); } return any; }
  damage(e, mult, poise, yaw, big, o = {}) {
    if (e.invul) { this.ui.dmg(e.x, 2.4, e.z, '무적', 'miss'); return; } const p = this.p, s = p.s, K = p.wd, back = K === WEAPONS.dual && e.state !== 'idle' && Math.abs(wrap(yaw - e.yaw)) < 1.05, cr = o.crit || back || Math.random() * 100 < s.crit; let stag = e.state === 'stag' ? (K === WEAPONS.hammer ? 2 : 1.35) : 1; if (o.tip) stag *= 1.35; if (p.rageT > 0) stag *= 1.3; if (K === WEAPONS.sword && p.counterT > 0 && !o.dot) { stag *= 1.7; p.counterT = 0; this.ui.dmg(p.x, 2.2, p.z, '반격', 'dodge'); } const v = Math.max(1, Math.round(s.atk * mult * rand(0.92, 1.08) * (cr ? 1 + s.cdmg / 100 : 1) * stag)); e.hp -= v; e.hit = 1; e.poise -= poise; e.showT = 4; const lc = s.leech + (p.rageT > 0 ? 5 : 0); if (lc) p.hp = Math.min(s.hp, p.hp + v * lc / 100); if (K === WEAPONS.axe && !o.dot) { e.bleed = (e.bleed ?? 0) + (o.bleed ?? 1); e.bleedT = 4.5; e.bleedA = s.atk; }
    const h = e.kind === 'boss' ? 2 : 1.15; this.ui.dmg(e.x, h + 0.7, e.z, v, cr ? 'crit' : ''); audio.play(cr ? 'crit' : 'hit'); const dx = dirX(yaw), dz = dirZ(yaw); this.fx.burst(e.x - dx * e.r, h, e.z - dz * e.r, cr ? 26 : 14, cr ? 0xffd070 : 0xff9048, { speed: cr ? 7 : 5, dx: dx * 2.5, dz: dz * 2.5 }); this.fx.burst(e.x, h, e.z, 6, ['ghoul', 'cultist'].includes(e.kind) ? 0x7a0e08 : 0x5c5040, { speed: 2.5, dx: dx * 2, dz: dz * 2, size: 0.13, life: 0.7 }); this.boomLight(e.x - dx, h, e.z - dz, 0xffa050, 14);
    if (e.state === 'idle') this.wake(e); if (e.hp <= 0) { this.kill(e, yaw); return; } if (e.bleed >= 5) { e.bleed = 0; this.ui.dmg(e.x, h + 1.2, e.z, '출혈 폭발', 'me'); this.fx.burst(e.x, h, e.z, 46, 0xd01010, { speed: 6, size: 0.13, life: 0.8 }); this.bleedHit(e, 1.7); if (e.hp <= 0) return; } if (!e.def.boss) { const k = (big ? 5.5 : 3) / (e.def.elite ? 2 : 1); e.vx += dx * k; e.vz += dz * k; }
    if (e.poise <= 0) { e.poise = e.def.poise; e.state = 'stag'; e.t = 0; e.stagT = e.def.boss ? 2.2 : e.def.elite ? 1.1 : 0.55; e.rig.play(clip('hurt', 0.12, e.stagT - 0.2, 0.3)); e.atk = null; if (e.def.boss || e.def.elite) this.ui.dmg(e.x, h + 1.3, e.z, '자세 붕괴!', 'crit'); }
  }
  bleedHit(e, m) { const v = Math.max(1, Math.round(e.bleedA * m)); e.hp -= v; e.showT = 4; this.ui.dmg(e.x, (e.kind === 'boss' ? 2.6 : 1.7), e.z, v, 'me'); if (e.hp <= 0) this.kill(e, e.yaw + Math.PI); }
  hurtPlayer(dmg, x, z, dm = 1) {
    const p = this.p; if (p.dead) return false; if (p.inv > 0 || p.state === 'leap' || p.state === 'dash' || p.state === 'roll' && p.t < 0.38) { if (p.state === 'roll' && !p.dodged) { p.dodged = true; p.counterT = 3; this.slow = 0.3; this.slowT = 0.38; p.st = Math.min(100, p.st + 26); p.cdQ = Math.max(0, p.cdQ - 1.2); p.cdR = Math.max(0, p.cdR - 1.2); this.ui.dmg(p.x, 2.1, p.z, '완벽 회피', 'dodge'); audio.play('dodge'); } return false; }
    const v = Math.max(1, Math.round(dmg * dm * rand(0.93, 1.07) * 70 / (70 + p.s.def) * (this.steady() ? 0.7 : 1))); p.hp -= v; p.hit = 1; this.ui.hurt = 1; this.ui.dmg(p.x, 1.9, p.z, v, 'me'); audio.play('hurt'); this.shake(0.45); this.hitstop(0.05); const a = Math.atan2(p.x - x, p.z - z); p.vx += dirX(a) * 6; p.vz += dirZ(a) * 6; this.fx.burst(p.x, 1.2, p.z, 14, 0xb01408, { speed: 3.5, size: 0.1, dx: dirX(a) * 2, dz: dirZ(a) * 2 });
    if (p.hp <= 0) { p.hp = 0; p.dead = true; p.y = 0; p.state = 'dead'; p.t = 0; p.rig.stop(); p.rig.tuck = 0; this.lock = null; this.slow = 0.35; this.slowT = 1; audio.play('die'); this.onDeath?.(); return true; }
    if (p.state !== 'spin' && !this.steady()) { p.state = 'hurt'; p.t = 0; p.inv = 0.55; p.combo = 0; p.rig.tuck = 0; p.rig.tumble(0); p.rig.play(clip('hurt', 0.08, 0.1, 0.22)); } else p.inv = 0.3; return true;
  }
  findLock() { const p = this.p; let b = null, bs = 1e9; for (const e of this.enemies) { if (e.hp <= 0) continue; const d = Math.hypot(e.x - p.x, e.z - p.z); if (d > 17 || !this.los(p.x, p.z, e.x, e.z)) continue; const s = d + Math.abs(wrap(Math.atan2(e.x - p.x, e.z - p.z) - this.cam.yaw)) * 7; if (s < bs) { bs = s; b = e; } } this.lock = b; }

  // ── 적 AI ──────────────────────────────────
  wake(e) { if (e.state !== 'idle') return; e.state = 'chase'; e.t = 0; for (const o of this.enemies) if (o !== e && o.state === 'idle' && o.room === e.room && !o.def.boss) { o.state = 'chase'; o.cd = rand(0.6, 2); } if (e.def.boss) this.startBoss(e); }
  startBoss(e) { this.barrier = true; e.state = 'roar'; e.t = 0; e.invul = true; e.rig.play(clip('roar', 0.5, 0.5, 0.9)); audio.play('roar'); audio.play('gate'); audio.boss = true; this.shake(0.8); this.ui.boss(e); this.fx.decal(1, e.x, e.z, 9, 0.9, this.d.theme.torch);
    const b = new Builder(), g = new THREE.Group(); for (const q of this.d.bossDoor) { const m = new THREE.Mesh(new THREE.PlaneGeometry(TILE, 5), this.barMat ??= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...G, c: { value: new THREE.Color() } }, vertexShader: 'varying vec3 w; void main(){ vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }', fragmentShader: 'varying vec3 w; uniform vec3 c; uniform float uTime; uniform sampler2D uGrunge; void main(){ float u=w.x+w.z; float n=texture2D(uGrunge,vec2(u*.12,w.y*.1-uTime*.16)).r; float m=texture2D(uGrunge,vec2(u*.23+uTime*.03,w.y*.16-uTime*.27)).r; float a=smoothstep(.4,.75,n*.6+m*.5)*smoothstep(5.,1.,w.y)+.05; gl_FragColor=vec4(c*a*1.1,1.); }' })); this.barMat.uniforms.c.value.set(this.d.theme.torch); m.position.set(q.x - q.dx * 0.55, 2.5, q.z - q.dy * 0.55); if (!q.horiz) m.rotation.y = Math.PI / 2; g.add(m); } this.barrierMesh = g; this.scene.add(g); }
  updateEnemies(dt) {
    const p = this.p, pr = this.d.rid[Math.floor(p.z / TILE) * N + Math.floor(p.x / TILE)]; let melee = 0, ranged = 0; for (const e of this.enemies) if (e.atk && e.hp > 0) e.def.ranged ? ranged++ : melee++;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i], dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz); e.t += dt; e.hit = damp(e.hit, 0, 11, dt); e.showT = (e.showT ?? 0) - dt; const u = e.rig.mat.userData.u; u.uHit.value = e.hit * 0.85;
      if (e.hp <= 0) { const t = e.t; e.rig.tumble(-Math.PI / 2 * smooth(t / 0.55), 0.12); u.uDis.value = smooth((t - 0.45) / 1.3); if (t > 0.4 && Math.random() < 0.6) this.fx.burst(e.x + rand(-0.6, 0.6), 0.25, e.z + rand(-0.6, 0.6), 1, 0xff8a3a, { speed: 0.6, g: -2.2, life: 1.2, size: 0.07 }); e.vx = damp(e.vx, 0, 5, dt); e.vz = damp(e.vz, 0, 5, dt); this.collide(e, e.vx * dt, e.vz * dt); this.poseEnemy(e, dt); if (e.wep && t > 1.2) e.wep.visible = false; if (t > 1.9) { this.removeEnemy(e); this.enemies.splice(i, 1); } continue; }
      const near = d < 32; e.rig.root.visible = near; if (e.cape) e.cape.mesh.visible = near; if (e.state === 'idle') { if ((pr === e.room?.id && (d < 13 || !e.def.boss)) || (d < 8 && !e.def.boss && this.los(e.x, e.z, p.x, p.z))) this.wake(e); else { if (near) { e.rig.update(dt, 0, 0); this.poseEnemy(e, dt); } continue; } }
      if (e.bleedT > 0 && !e.invul) { const b = e.bleedT; e.bleedT -= dt; if (e.bleedT <= 0) e.bleed = 0; else if (Math.floor(b * 2) !== Math.floor(e.bleedT * 2) && e.bleed) { this.fx.burst(e.x, 1.1, e.z, 5, 0xb00c0c, { speed: 1.4, size: 0.1 }); this.bleedHit(e, 0.05 * e.bleed); if (e.hp <= 0) continue; } }
      let tx = 0, tz = 0, acc = 8; const to = Math.atan2(dx, dz), sp = e.def.spd * (e.rage ? 1.2 : 1); e.cd -= dt * (e.rage ? 1.35 : 1); for (const k in e.cds) e.cds[k] -= dt;
      if (e.state === 'roar') { e.yaw = dampAngle(e.yaw, to, 4, dt); if (e.t > 1.9) { e.state = 'chase'; e.invul = false; e.cd = 0.3; } }
      else if (e.state === 'stag') { e.stagT -= dt; if (e.stagT <= 0) { e.state = 'chase'; e.cd = Math.max(e.cd, 0.25); } }
      else if (e.state === 'atk') this.enemyAttack(e, dt, d, to);
      else if (p.dead) { e.rig.stop(); }
      else {
        const see = this.los(e.x, e.z, p.x, p.z), mv = this.steer(e), gap = d - e.r - p.r; e.poise = Math.min(e.def.poise, e.poise + dt * 0.25); e.sideT -= dt; if (e.sideT < 0) { e.sideT = rand(1, 2.6); e.side = Math.random() < 0.5 ? -1 : 1; } e.yaw = dampAngle(e.yaw, see ? to : mv, 8, dt);
        const want = e.def.ranged ?? 0; let f = 0, sd = 0;
        if (want) { if (!see || d > want) f = 1; else if (d < want * 0.5) f = -0.85; else sd = e.side * 0.45; if (see && e.cd <= 0 && d < want + 4 && ranged < 2) { this.startAtk(e, d); ranged++; } }
        else { const wait = e.cd > 0 || (melee >= 2 && !e.def.boss && !e.def.elite); if (gap > (wait ? 2.4 : 0.9)) f = 1; else if (wait) { sd = e.side * 0.5; f = gap < 1.4 ? -0.5 : 0; } if (!wait && see) { const n = this.startAtk(e, d); if (n) melee++; } }
        const s2 = sp * (Math.abs(f) + Math.abs(sd) > 1 ? 0.85 : 1); tx = dirX(mv) * f * s2 + dirZ(to) * sd * s2; tz = dirZ(mv) * f * s2 - dirX(to) * sd * s2;
      }
      if (e.lungeT > 0) { e.lungeT -= dt; tx += dirX(e.yaw) * e.lunge; tz += dirZ(e.yaw) * e.lunge; acc = 26; if (e.sweep && !e.landed && d < e.r + p.r + e.sweep.reach * 0.55 && Math.abs(wrap(to - e.yaw)) < 1.1) { e.landed = true; this.hurtPlayer(e.sweep.dmg, e.x, e.z, e.dm); } } else e.sweep = null;
      for (const o of this.enemies) if (o !== e && o.hp > 0) { const ax = e.x - o.x, az = e.z - o.z, q = Math.hypot(ax, az), m = e.r + o.r + 0.25; if (q < m && q > 1e-3) { const k = (m - q) * 5 / q; tx += ax * k; tz += az * k; } }
      e.vx = damp(e.vx, tx, acc, dt); e.vz = damp(e.vz, tz, acc, dt); const m = e.r + p.r; if (d < m && d > 1e-3 && !p.dead) { const k = (m - d) / d; if (p.state !== 'roll') { const w = e.def.boss ? 0.9 : 0.3; e.x -= dx * k * (1 - w); e.z -= dz * k * (1 - w); this.collide(p, dx * k * w, dz * k * w); } }
      this.collide(e, e.vx * dt, e.vz * dt); if (near) { const fx = dirX(e.yaw), fz = dirZ(e.yaw), K = e.rig.root.scale.x; e.rig.update(dt * (e.state === 'atk' && e.rage ? 1.15 : 1), (e.vx * fx + e.vz * fz) / K * (e.lungeT > 0 ? 0.3 : 1), (e.vx * fz - e.vz * fx) / K); this.poseEnemy(e, dt); }
      if (e.def.boss && !e.rage && e.hp < e.max * 0.55 && e.state !== 'atk') { e.rage = true; e.state = 'roar'; e.t = 0; e.invul = true; e.rig.play(clip('roar', 0.5, 0.5, 0.9)); audio.play('roar'); this.shake(0.9); this.fx.decal(1, e.x, e.z, 10, 0.9, this.d.theme.torch); this.ui.toast('군주가 분노합니다', '#ff7a4a'); u.uGlow.value.set(this.d.theme.torch).multiplyScalar(0.35); for (const s of [-1, 1]) this.spawn('ghoul', this.d.boss.wx + s * 7, this.d.boss.wz, this.d.boss, true); }
    }
  }
  startAtk(e, d) { const g = d - e.r - this.p.r; const c = e.def.atks.map((a, i) => i).filter((i) => { const a = e.def.atks[i]; if (a.hidden || (a.p2 && !e.rage) || (e.cds[i] ?? 0) > 0) return false; return a.shoot || a.rain || a.nova ? true : g < (a.from ?? a.reach * 0.72) && (!a.from || g > 2.2); }); if (!c.length) return false; this.setAtk(e, pick(c)); return true; }
  setAtk(e, i) {
    const a = e.def.atks[i]; e.state = 'atk'; e.atk = a; e.t = 0; e.at = 0; e.done = false; e.landed = false; e.cds[i] = a.cd ?? (a.rain ? 13 : a.nova ? 9 : a.line ? 6 : 0); e.rig.play(a.c); const th = this.d.theme.torch, hot = 0xff3a18; e.warned = false;
    if (a.slam) { e.sx = null; } if (a.line) this.fx.decal(2, e.x + dirX(e.yaw) * 5, e.z + dirZ(e.yaw) * 5, 5.5, a.c.tw, hot, { ry: Math.atan2(this.p.x - e.x, this.p.z - e.z), w: 1.2, i: 0.9 }).userData.fol = null;
    if (a.nova) this.fx.decal(3, e.x, e.z, 3, a.c.tw + 0.3, th); if (a.shoot === 'mine') { const x = this.p.x + this.p.vx * 0.35, z = this.p.z + this.p.vz * 0.35; this.fx.decal(0, x, z, 2.1, a.c.tw + 0.35, 0xb060ff); this.hazards.push({ x, z, r: 2.1, t: a.c.tw + 0.35, dmg: a.dmg * e.dm, c: 0xb060ff }); }
  }
  enemyAttack(e, dt, d, to) {
    const a = e.atk, c = a?.c; if (!a) { e.state = 'chase'; return; } const p = this.p; e.at += dt * (e.rage ? 1.15 : 1); const t = e.at; const track = a.line ? (t < c.tw * 0.12 ? 9 : 0) : t < c.tw * 0.72 ? 7 : t < c.tw ? 1.4 : 0; if (track) e.yaw = dampAngle(e.yaw, to, track, dt); if (a.line && t < 0.12) e.yaw = to;
    if (a.slam && t > c.tw * 0.5 && e.sx == null) { const o = a.reach * 0.62; e.sx = e.x + dirX(e.yaw) * o; e.sz = e.z + dirZ(e.yaw) * o; this.fx.decal(0, e.sx, e.sz, a.slam, c.tw * 0.5 + c.ta * 0.6, 0xff3a18, { i: 0.9 }); }
    if (!e.warned && t > c.tw - 0.24) { e.warned = true; if (!a.shoot) { e.rig.root.updateMatrixWorld(true); const q = e.wep ? e.wep.localToWorld(V.set(0, 0, e.wep.userData.len * 0.85)) : e.rig.bone('haR').getWorldPosition(V); this.fx.burst(q.x, q.y, q.z, 7, 0xffe0a0, { speed: 1.4, g: 0, life: 0.25, size: e.def.boss ? 0.3 : 0.16 }); if (d < 6) audio.play('warn'); } }
    if (t > c.tw * 0.8 && t < c.tw + c.ta + 0.08 && !a.shoot) this.weaponTrail(e);
    if (!e.done && t >= c.tw + c.ta * 0.4) {
      e.done = true; const sh = e.dm, th = this.d.theme.torch;
      if (a.shoot === 'arrow') { const m = new THREE.Mesh(this.arrowGeo, this.mats.prop); this.scene.add(m); audio.play('bow'); this.shots.push({ m, arrow: true, x: e.x + dirX(e.yaw) * 0.6, z: e.z + dirZ(e.yaw) * 0.6, y: 1.3, yaw: to, v: 17, life: 1.5, r: 0.28, dmg: a.dmg * sh, c: 0xc0d0ff }); }
      else if (a.shoot === 'orb') { for (const o of this.floor > 2 ? [-0.22, 0, 0.22] : [0]) this.shootOrb(e.x + dirX(e.yaw) * 0.7, 1.3, e.z + dirZ(e.yaw) * 0.7, to + o, 8.5, a.dmg * sh, 0xa050ff, 0.55, o === 0 ? 0.9 : 0); audio.play('fire'); }
      else if (a.rain) { for (let i = 0; i < a.rain; i++) { const r = i ? rand(1.5, 7) : 0, q = rand(0, TAU), x = p.x + Math.cos(q) * r + p.vx * 0.3, z = p.z + Math.sin(q) * r + p.vz * 0.3, w = 1.0 + i * 0.16; this.fx.decal(0, x, z, 2.2, w, 0xff3a18, { i: 0.9 }); this.hazards.push({ x, z, r: 2.2, t: w, dmg: a.dmg * sh, c: th, fall: true }); } audio.play('fire'); this.shake(0.4); }
      else if (a.nova) { for (let i = 0; i < a.nova; i++) this.shootOrb(e.x, 1.1, e.z, e.yaw + i / a.nova * TAU, 7, a.dmg * sh, th, 0.6); if (e.rage) this.hazards.push({ later: () => { for (let i = 0; i < a.nova; i++) this.shootOrb(e.x, 1.1, e.z, e.yaw + (i + 0.5) / a.nova * TAU, 7, a.dmg * sh, th, 0.6); audio.play('fire'); }, t: 0.45 }); audio.play('boom'); this.boomLight(e.x, 2, e.z, th, 60); this.shake(0.3); }
      else if (a.slam) { const x = e.sx, z = e.sz; if (Math.hypot(p.x - x, p.z - z) < a.slam + p.r * 0.5) this.hurtPlayer(a.dmg, e.x, e.z, sh); this.fx.decal(1, x, z, a.slam * 1.3, 0.5, th); this.fx.burst(x, 0.15, z, 40, th, { speed: 7, life: 0.7 }); this.fx.burst(x, 0.15, z, 16, 0x6a5a48, { speed: 3, life: 1, size: 0.3, g: 2 }); audio.play('boom'); this.shake(d < 12 ? 0.55 : 0.2); this.boomLight(x, 1.2, z, th, 50); if (a.ring) { const R = 11; this.fx.decal(1, x, z, R, 1.1, th, { i: 1.6 }); this.hazards.push({ ring: true, x, z, R, t: 1.1, max: 1.1, dmg: a.dmg * 0.55 * sh, hit: false }); } }
      else { e.lunge = a.step ?? 0; e.lungeT = c.ta * (a.step > 9 ? 1 : 0.8); audio.play(e.def.boss ? 'heavy' : 'swing'); const g = d - e.r - p.r; if (a.from) e.sweep = a; else if (g < a.reach * 0.86 && Math.abs(wrap(to - e.yaw)) < a.arc) e.pend = 0.05; }
    }
    if (e.pend > 0 && (e.pend -= dt) <= 0) { const g = d - e.r - p.r; if (g < a.reach * 0.86 && Math.abs(wrap(to - e.yaw)) < a.arc) this.hurtPlayer(a.dmg, e.x, e.z, e.dm); }
    if (t >= c.tw + c.ta + c.tr) { if (a.next != null && d < a.reach + 2.5 && !p.dead) { this.setAtk(e, a.next); return; } e.state = 'chase'; e.atk = null; e.cd = e.def.boss ? rand(0.2, 0.7) : e.def.elite ? rand(0.5, 1.3) : rand(0.6, 1.7); }
  }
  shootOrb(x, y, z, yaw, v, dmg, c, size, home = 0) { const m = this.fx.orb(c, size * 1.9); if (m) this.shots.push({ m, x, z, y, yaw, v, life: 3, r: 0.36, dmg, c, home }); }
  poseEnemy(e, dt = 0.016) { const r = e.rig.root; r.position.set(e.x, 0, e.z); r.rotation.y = e.yaw; r.updateMatrixWorld(true); if (e.cape) e.cape.update(dt, e.rig, e.yaw); }
  kill(e, yaw) {
    e.hp = 0; e.t = 0; e.state = 'dead'; e.atk = null; e.rig.stop(); e.rig.mesh.castShadow = false; this.kills++; e.vx = dirX(yaw) * 5; e.vz = dirZ(yaw) * 5; audio.play('die'); if (this.lock === e) { this.lock = null; this.p.wasLock = true; } if (e.def.elite || e.def.boss) { this.hitstop(0.13); this.slow = 0.35; this.slowT = e.def.boss ? 1.4 : 0.35; }
    const f = this.floor, s = this.save, k = 1.28 ** (f - 1); this.gainXp(Math.round(e.def.xp * (1 + (f - 1) * 0.35))); const g = Math.round(e.def.gold * k * rand(0.8, 1.25) * (1 + this.p.s.gold / 100)), n = e.def.boss ? 16 : e.def.elite ? 6 : 3; for (let i = 0; i < n; i++) this.drop('gold', e.x, e.z, Math.ceil(g / n));
    if (Math.random() < (e.def.elite || e.def.boss ? 1 : 0.3)) this.drop('stone', e.x, e.z, e.def.boss ? 8 + f * 2 : e.def.elite ? 3 : 1); if (Math.random() < (e.def.elite ? 0.5 : 0.11) && !e.def.boss) this.drop('potion', e.x, e.z, 1);
    if (e.def.boss) { for (let i = 0; i < 3; i++) this.drop('item', e.x, e.z, makeItem(f, Math.max(i === 0 ? 3 : 2, rollRarity(f, 2)))); this.endBoss(e); } else if (Math.random() < (e.def.elite ? 0.9 : 0.17)) this.drop('item', e.x, e.z, makeItem(f, rollRarity(f, e.def.elite ? 1 : 0)));
  }
  endBoss(e) { this.bossDead = true; this.barrier = null; this.barrierMesh?.removeFromParent(); this.ui.boss(null); audio.boss = false; audio.play('legend'); this.shake(1); for (const o of this.enemies) if (o !== e && o.room === e.room && o.hp > 0) this.kill(o, 0); this.ui.banner('군주 처치', `${this.floor}층을 정복했습니다`); const b = this.d.boss; this.portal = { type: 'portal', x: b.wx, z: b.wz, r: 2.4, label: `${this.floor + 1}층으로 내려가기`, keep: true }; this.d.interact.push(this.portal); this.save.best = Math.max(this.save.best, this.floor + 1); this.persist?.(); }
  gainXp(v) { const s = this.save; s.xp += v; let up = false; while (s.xp >= xpNeed(s.lvl)) { s.xp -= xpNeed(s.lvl); s.lvl++; up = true; } if (up) { this.dress(); this.p.hp = this.p.s.hp; audio.play('level'); this.ui.toast(`레벨 ${s.lvl} 달성 · 체력이 모두 회복되었습니다`, '#ffc56a'); this.fx.burst(this.p.x, 0.4, this.p.z, 60, 0xffc56a, { speed: 3.5, g: -3, life: 1.2, size: 0.1 }); this.fx.decal(1, this.p.x, this.p.z, 3.5, 0.8, 0xffc56a); } }

  // ── 투사체 · 장판 · 전리품 ─────────────────
  killShot(s) { if (s.boom) { this.p.thrown = false; this.p.wep.visible = true; } if (s.arrow) s.m.removeFromParent(); else s.m.visible = false; }
  updateShots(dt) {
    const p = this.p; for (let i = this.shots.length - 1; i >= 0; i--) { const s = this.shots[i]; s.life -= dt; if (s.home > 0) { s.home -= dt; s.yaw += clamp(wrap(Math.atan2(p.x - s.x, p.z - s.z) - s.yaw), -1.5 * dt, 1.5 * dt); } s.x += dirX(s.yaw) * s.v * dt; s.z += dirZ(s.yaw) * s.v * dt; s.m.position.set(s.x, s.y, s.z); if (s.arrow) s.m.rotation.y = s.yaw; let end = s.life <= 0;
      if (s.boom) { s.m.rotation.set(Math.PI / 2, 0, 0); s.m.rotation.order = 'YXZ'; s.m.rotation.set(0, this.time * 24, HPI); this.fx.burst(s.x, s.y, s.z, 1, s.c, { speed: 0.8, life: 0.4, size: 0.12 }); if (s.out > 0) { s.out -= dt; if (s.out <= 0 || this.d.solid(Math.floor((s.x + dirX(s.yaw) * 0.5) / TILE), Math.floor((s.z + dirZ(s.yaw) * 0.5) / TILE))) { s.out = 0; s.hits.clear(); } } else { s.yaw = Math.atan2(p.x - s.x, p.z - s.z); s.v = Math.min(26, s.v + dt * 30); if (Math.hypot(p.x - s.x, p.z - s.z) < 0.9) s.life = 0; } end = s.life <= 0; } else if (this.d.solid(Math.floor(s.x / TILE), Math.floor(s.z / TILE)) || this.d.colliders.some((c) => c.tall && Math.hypot(c.x - s.x, c.z - s.z) < c.r)) end = !s.wave || s.life <= 0 || this.d.solid(Math.floor(s.x / TILE), Math.floor(s.z / TILE));
      if (s.own) { if (s.wave) { s.m.material.uniforms.a.value = clamp(s.life * 4, 0, 1); this.fx.burst(s.x + rand(-1, 1), 0.4, s.z + rand(-1, 1), 2, 0xff7a28, { speed: 1.4, g: -2, life: 0.6 }); this.boomLight(s.x, 1, s.z, 0xff7a28, 26); } for (const e of this.enemies) if (e.hp > 0 && !s.hits.has(e) && Math.hypot(e.x - s.x, e.z - s.z) < s.r + e.r) { s.hits.add(e); this.damage(e, s.dmg, s.poise ?? 3, s.yaw, s.wave || s.boom); if (s.boom) this.hitstop(0.035); } }
      else { if (!s.arrow && Math.random() < 0.5) this.fx.burst(s.x, s.y, s.z, 1, s.c, { speed: 0.5, g: 0, life: 0.45, size: 0.13 }); if (!p.dead && Math.hypot(p.x - s.x, p.z - s.z) < s.r + p.r) { const roll = p.state === 'roll'; this.hurtPlayer(s.dmg, s.x - dirX(s.yaw), s.z - dirZ(s.yaw)); if (!roll) end = true; } }
      if (end) { this.fx.burst(s.x, s.y, s.z, s.arrow ? 5 : 14, s.c, { speed: 3 }); this.killShot(s); this.shots.splice(i, 1); } }
    for (let i = this.hazards.length - 1; i >= 0; i--) { const h = this.hazards[i]; h.t -= dt; if (h.ring) { const r = (1 - h.t / h.max) * h.R, d = Math.hypot(p.x - h.x, p.z - h.z); if (!h.hit && Math.abs(d - r) < 0.45 && r > 2) { h.hit = true; this.hurtPlayer(h.dmg, h.x, h.z); } if (h.t <= 0) this.hazards.splice(i, 1); continue; } if (h.t > 0) { if (h.fall && h.t < 0.4) this.fx.burst(h.x, h.t * 22, h.z, 2, h.c, { speed: 0.8, life: 0.3, size: 0.3, g: 0 }); continue; } this.hazards.splice(i, 1); if (h.later) { h.later(); continue; } if (h.own) { this.areaHit(h.x, h.z, h.r, h.dmg, h.poise, h.own); this.blast(h.x, h.z, h.r * 1.2, h.c, 24); for (let k = 0; k < 6; k++) this.fx.spawn(h.x + rand(-0.6, 0.6), 0.1, h.z + rand(-0.6, 0.6), { vx: 0, vy: rand(4, 9), vz: 0, g: 12, life: 0.7, size: 0.4, c: new THREE.Color(h.c) }); this.shake(0.2); continue; } if (Math.hypot(p.x - h.x, p.z - h.z) < h.r + 0.15) this.hurtPlayer(h.dmg, h.x, h.z); this.fx.decal(1, h.x, h.z, h.r * 1.3, 0.45, h.c); this.fx.burst(h.x, 0.2, h.z, 26, h.c, { speed: 6 }); audio.play('boom'); this.shake(0.2); this.boomLight(h.x, 1, h.z, h.c, 40); }
  }
  drop(type, x, z, v) { let m; if (type === 'item') { const w = v.slot === 'weapon'; m = new THREE.Mesh(w ? this.weapon(v.kind, 0xff7a28, 0).geo : this.gemGeo, w ? this.mats.prop : this.lootMats[v.rarity]); if (w) m.scale.setScalar(0.8); const b = this.fx.orb(RARITY[v.rarity].color, 1); m.userData.b = b; } else { m = new THREE.Mesh(type === 'gold' ? this.coinGeo : this.gemGeo, type === 'gold' ? this.mats.prop : this.lootMats[type === 'stone' ? 2 : 1]); if (type !== 'gold') m.scale.setScalar(0.75); } const a = rand(0, TAU), s = rand(1.4, 3.8); this.scene.add(m); this.loot.push({ type, v, m, x, z, y: 0.9, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: rand(3, 5), t: 0, r: 0.15 }); if (type === 'item' && v.rarity >= 3) audio.play('legend'); }
  updateLoot(dt) {
    const p = this.p; for (let i = this.loot.length - 1; i >= 0; i--) { const l = this.loot[i]; l.t += dt; l.vy -= 14 * dt; l.y += l.vy * dt; const g = l.type === 'item' ? 0.55 : 0.3; if (l.y < g) { l.y = g; l.vy = Math.abs(l.vy) > 1 ? -l.vy * 0.4 : 0; l.vx *= 0.6; l.vz *= 0.6; } const d = Math.hypot(p.x - l.x, p.z - l.z); if (l.t > 0.7 && d < (l.type === 'item' ? 2 : 4.5) && !p.dead) { const k = 11 * dt / Math.max(0.3, d); l.x += (p.x - l.x) * k; l.z += (p.z - l.z) * k; l.y = lerp(l.y, 0.9, 6 * dt); } else this.collide(l, l.vx * dt, l.vz * dt);
      l.m.position.set(l.x, l.y + Math.sin(l.t * 2.5) * 0.05, l.z); l.m.rotation.y = l.t * 2.2; if (l.m.userData.b) { const b = l.m.userData.b; b.visible = true; b.position.set(l.x, l.y + 0.1, l.z); b.scale.setScalar(0.9 + l.v.rarity * 0.18); b.material.uniforms.a.value = 0.25 + l.v.rarity * 0.08; if (l.v.rarity > 1 && Math.random() < 0.3) this.fx.burst(l.x, l.y, l.z, 1, RARITY[l.v.rarity].color, { speed: 0.5, g: -3, life: 1.1, size: 0.08 }); }
      if (l.t > 0.7 && d < 0.75 && !p.dead) { const s = this.save; if (l.type === 'gold') { s.gold += l.v; audio.play('gold'); this.ui.gain('gold', l.v); } else if (l.type === 'stone') { s.stones += l.v; audio.play('gold'); this.ui.gain('stone', l.v); } else if (l.type === 'potion') { if (s.potions >= 5) continue; s.potions++; audio.play('heal'); this.ui.gain('potion', 1); } else { if (s.inv.length >= 30) { if (!l.full) { l.full = true; this.ui.toast('가방이 가득 찼습니다. I 키로 정리하세요', '#ff9a7a'); } continue; } s.inv.push(l.v); this.ui.got(l.v); audio.play('loot'); } l.m.removeFromParent(); if (l.m.userData.b) l.m.userData.b.visible = false; this.loot.splice(i, 1); } }
  }
  updateInteract(dt) {
    const p = this.p, d = this.d; let best = null, bd = 9; for (const o of d.interact) { if (o.lidT != null && o.lidT < 1) { o.lidT = Math.min(1, o.lidT + dt * 1.8); o.lid.rotation.x = -1.9 * smooth(o.lidT); } if (o.used) continue; const q = Math.hypot(o.x - p.x, o.z - p.z); if (q < o.r && q < bd) { bd = q; best = o; } } this.near = best; if (this.portal) { if (!this.portal.fx || !this.portal.fx.visible || this.portal.fx.userData.life > 8) { this.portal.fx = this.fx.decal(3, this.portal.x, this.portal.z, 2.6, 10, d.theme.accent, { i: 1.6 }); } this.fx.burst(this.portal.x + rand(-1.6, 1.6), 0.1, this.portal.z + rand(-1.6, 1.6), 1, d.theme.accent, { speed: 0.4, g: -4, life: 1.2, size: 0.11 }); }
    if (best && this.press.use && !p.dead) { if (best.type === 'chest') { best.used = true; best.lidT = 0; audio.play('loot'); const f = this.floor; for (let i = 0; i < 6; i++) this.drop('gold', best.x, best.z, Math.round(rand(6, 12) * (best.rare ? 2.5 : 1) * 1.28 ** (f - 1))); this.drop('stone', best.x, best.z, best.rare ? 5 : 2); this.drop('item', best.x, best.z, makeItem(f, Math.max(best.rare ? 2 : 0, rollRarity(f, best.rare ? 2 : 0.6)))); if (best.rare) this.drop('item', best.x, best.z, makeItem(f, Math.max(1, rollRarity(f, 1)))); this.fx.burst(best.x, 0.7, best.z, 30, 0xffc060, { speed: 3 }); } else if (best.type === 'fountain') { best.used = true; p.healLeft = p.s.hp; this.save.potions = Math.max(3, this.save.potions); audio.play('heal'); this.ui.heal = 1; this.ui.toast('체력과 물약이 채워졌습니다', '#5fe0b4'); this.fx.burst(p.x, 0.8, p.z, 40, 0x3fe0b4, { speed: 2, g: -3, life: 1.2 }); } else if (best.type === 'anvil') this.ui.openBag(true); else if (best.type === 'portal') this.onDescend?.(); }
  }
  // ── 카메라 ─────────────────────────────────
  updateCamera(dt, title) {
    const c = this.cam, p = this.p, cam = this.camera; if (title) { const b = this.d.start, t = this.time * 0.045; const a = p.yaw + 0.55 + Math.sin(t * 2) * 0.25; cam.position.set(p.x + dirX(a) * 3.1, 1.35 + Math.sin(t * 3) * 0.12, p.z + dirZ(a) * 3.1); const s = dirZ(a), q = -dirX(a); cam.lookAt(p.x - s * 0.95, 1.2, p.z - q * 0.95); cam.fov = 50; cam.updateProjectionMatrix(); return; }
    if (this.lock) { const l = this.lock, a = Math.atan2(l.x - p.x, l.z - p.z); c.yaw = dampAngle(c.yaw, a, 7, dt); c.pitch = damp(c.pitch, l.def.boss ? 0.16 : 0.27, 4, dt); } c.pitch = clamp(c.pitch, -0.35, 1.05);
    c.x = damp(c.x ?? p.x, p.x, 18, dt); c.z = damp(c.z ?? p.z, p.z, 18, dt); if (Math.hypot(c.x - p.x, c.z - p.z) > 4) { c.x = p.x; c.z = p.z; } const cp = Math.cos(c.pitch), dx = -dirX(c.yaw) * cp, dy = Math.sin(c.pitch), dz = -dirZ(c.yaw) * cp, hx = c.x, hy = 1.62, hz = c.z; const want = this.boss?.state !== 'idle' && this.boss?.hp > 0 && this.barrier ? 5.4 : 4.0, off = 0.42; let max = want; const ox = -dirZ(c.yaw) * off, oz = dirX(c.yaw) * off;
    for (let t = 0.3; t <= want + 0.3; t += 0.12) { const x = hx + ox * Math.min(1, t) + dx * t, y = hy + dy * t, z = hz + oz * Math.min(1, t) + dz * t; let bl = y > 6 || y < 0.25; if (!bl) for (const [a, b] of [[0.28, 0], [-0.28, 0], [0, 0.28], [0, -0.28]]) if (this.d.solid(Math.floor((x + a) / TILE), Math.floor((z + b) / TILE))) { bl = true; break; } if (!bl) for (const q of this.d.colliders) if (q.tall && (x - q.x) ** 2 + (z - q.z) ** 2 < (q.r + 0.18) ** 2) { bl = true; break; } if (bl) { max = Math.max(0.6, t - 0.3); break; } }
    c.dist = max < c.dist ? damp(c.dist, max, 26, dt) : damp(c.dist, max, 4, dt); const d = c.dist, k = Math.min(1, d); this.trauma = Math.max(0, this.trauma - dt * 1.6); const s = this.trauma ** 2, T = this.time * 38; const sx = Math.sin(T * 1.1) * s * 0.055, sy = Math.sin(T * 1.37 + 2) * s * 0.05; cam.position.set(hx + ox * k + dx * d, clamp(hy + dy * d, 0.25, 6), hz + oz * k + dz * d); cam.rotation.order = 'YXZ'; cam.rotation.set(-c.pitch + sy, c.yaw + Math.PI + sx, sx * 0.5); const f = Math.hypot(p.vx, p.vz) > 5.6 && p.state === 'free' ? 64 : 59; c.fov = damp(c.fov, f, 6, dt); if (Math.abs(cam.fov - c.fov) > 0.01) { cam.fov = c.fov; cam.updateProjectionMatrix(); }
    p.rig.mesh.visible = p.cape.mesh.visible = d > 0.95; p.wep.visible = d > 0.95 && !p.thrown; if (p.wep2) p.wep2.visible = d > 0.95;
  }
  update(raw, mode) {
    this.time += raw; if (mode === 'title') { const p = this.p; p.rig.update(raw, 0, 0); this.placePlayer(raw); this.fx.update(raw, this.camera); this.updateCamera(raw, true); return; }
    let dt = raw; if (this.stopT > 0) { this.stopT -= raw; dt *= 0.06; } if (this.slowT > 0) { this.slowT -= raw; dt *= this.slow; }
    this.updatePlayer(dt); this.updateFlow(); this.updateEnemies(dt); this.updateShots(dt); this.updateLoot(dt); this.updateInteract(dt); this.fx.update(dt, this.camera); this.flash.intensity = damp(this.flash.intensity, 0, 11, raw); this.updateCamera(raw); this.press = {};
  }
}
export const xpNeed = (l) => Math.round(70 * l ** 1.45);
