import * as THREE from 'three';
import { rng, clamp } from './util.js';
import { isOut, outTheme } from './journey.js';
import { buildOutside } from './outside.js';
import { Builder, P, mat, box, ball, cyl, cone, torus, lathe, limb } from './geo.js';

export const TILE = 2, N = 50, WORLD = N * TILE, WALL_H = 6.4;
export const THEMES = [
  { name: '잿빛 지하묘지', torch: 0xff8436, accent: 0x5f86d8, fog: 0x0b0e16, sun: 0xa3b4cc, banner: 0x7a1012 },
  { name: '얼어붙은 회랑', torch: 0x6fb2ff, accent: 0xff8c4a, fog: 0x0a1119, sun: 0x9cc0ee, banner: 0x123a6e },
  { name: '썩은 성소', torch: 0xb4e04c, accent: 0xb06cff, fog: 0x0c120d, sun: 0x9cc7a4, banner: 0x37521a },
  { name: '핏빛 왕좌', torch: 0xff4f2a, accent: 0xff9a50, fog: 0x140a0b, sun: 0xd6918c, banner: 0x58060c },
];

// ── 배치 ─────────────────────────────────────────────
function layout(seed) {
  for (let attempt = 0; ; attempt++) {
    const r = rng(seed * 7919 + attempt * 104729 + 13);
    const rooms = [];
    const tryRoom = (w, h, type) => {
      for (let i = 0; i < 260; i++) {
        const x = r.int(3, N - w - 4), y = r.int(3, N - h - 4);
        if (rooms.every((o) => x + w + 3 < o.x || o.x + o.w + 3 < x || y + h + 3 < o.y || o.y + o.h + 3 < y)) { const room = { x, y, w, h, type, id: rooms.length, links: [] }; rooms.push(room); return room; }
      }
      return null;
    };
    if (!tryRoom(14, 14, 'boss')) continue;
    for (let i = 0; i < 8; i++) tryRoom(r.pick([8, 9, 9, 11, 11]), r.pick([8, 9, 9, 11]), 'combat');
    if (rooms.length < 7) continue;
    for (const o of rooms) { o.cx = o.x + (o.w >> 1); o.cy = o.y + (o.h >> 1); o.wx = (o.cx + 0.5) * TILE; o.wz = (o.cy + 0.5) * TILE; }
    const grid = new Uint8Array(N * N), rid = new Int8Array(N * N).fill(-1);
    const boss = rooms[0];
    const inBoss = (x, y, m) => x >= boss.x - m && x < boss.x + boss.w + m && y >= boss.y - m && y < boss.y + boss.h + m;
    const path = (a, b, flip) => {
      const c = [], [x0, y0, x1, y1] = [a.cx, a.cy, b.cx, b.cy];
      const mx = flip ? x0 : x1, my = flip ? y1 : y0;
      for (let x = Math.min(x0, x1) - 1; x <= Math.max(x0, x1) + 1; x++) for (let k = -1; k <= 1; k++) c.push([x, (flip ? y1 : y0) + k]);
      for (let y = Math.min(y0, y1) - 1; y <= Math.max(y0, y1) + 1; y++) for (let k = -1; k <= 1; k++) c.push([mx + k, y]);
      return c.filter(([x, y]) => x > 0 && y > 0 && x < N - 1 && y < N - 1 && (mx !== undefined && my !== undefined));
    };
    const connect = (a, b, avoid) => {
      for (const f of r() < 0.5 ? [0, 1] : [1, 0]) {
        const c = path(a, b, f); if (avoid && c.some(([x, y]) => inBoss(x, y, 2))) continue;
        for (const [x, y] of c) grid[y * N + x] = 2; a.links.push(b); b.links.push(a); return true;
      }
      return false;
    };
    const dist = (a, b) => Math.abs(a.cx - b.cx) + Math.abs(a.cy - b.cy);
    const inTree = [rooms[1]], rest = rooms.slice(2); let ok = true;
    while (rest.length && ok) {
      let best = null; for (const a of inTree) for (const b of rest) { const d = dist(a, b); if (!best || d < best.d) best = { a, b, d }; }
      ok = connect(best.a, best.b, true); inTree.push(best.b); rest.splice(rest.indexOf(best.b), 1);
    }
    if (!ok) continue;
    const near = rooms.slice(1).sort((a, b) => dist(a, boss) - dist(b, boss))[0];
    connect(near, boss, false);
    const extra = rooms.slice(1).flatMap((a) => rooms.slice(1).filter((b) => b.id > a.id && !a.links.includes(b)).map((b) => [a, b])).sort((p, q) => dist(...p) - dist(...q))[0];
    if (extra) connect(extra[0], extra[1], true);
    for (const o of rooms) for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) { grid[y * N + x] = 1; rid[y * N + x] = o.id; }
    // 시작점 = 보스에서 가장 먼 방
    const depth = new Map([[boss, 0]]), q = [boss]; while (q.length) { const a = q.shift(); for (const b of a.links) if (!depth.has(b)) { depth.set(b, depth.get(a) + 1); q.push(b); } }
    const by = rooms.slice(1).sort((a, b) => depth.get(b) - depth.get(a) || dist(b, boss) - dist(a, boss));
    if (depth.get(by[0]) < 3) continue;
    by[0].type = 'start';
    const leaf = by.slice(1).filter((o) => o.links.length === 1); if (leaf[0]) leaf[0].type = 'treasure';
    const mid = by.slice(1).filter((o) => o.type === 'combat'); mid[mid.length >> 1].type = 'shrine';
    for (const o of rooms) o.depth = depth.get(by[0]) - depth.get(o);
    return { grid, rid, rooms, start: by[0], boss, r };
  }
}

// ── 건설 ─────────────────────────────────────────────
export function buildDungeon(floor, mats, uH) {
  const L = layout(floor * 31 + 5), { grid, rid, rooms, r } = L;
  const theme = isOut(floor) ? outTheme(floor) : THEMES[(floor - 1) % THEMES.length];
  const solid = (x, y) => x < 0 || y < 0 || x >= N || y >= N || grid[y * N + x] === 0;
  const group = new THREE.Group();
  const chunks = new Map(), colliders = [], lights = [], flames = [], shafts = [], interact = [];
  const B = (kind, x, z) => { const k = `${kind}|${Math.floor(x / 24)}|${Math.floor(z / 24)}`; if (!chunks.has(k)) chunks.set(k, new Builder()); return chunks.get(k); };
  const put = (kind, x, y, z, ry, list) => { // list: [geo, mat, {p,r,s}]
    const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), b = B(kind, x, z);
    for (const [g, mt, o] of list) b.add(g, mt, { ...(o ?? {}), m });
  };
  const col = (x, z, rad, tall = false) => colliders.push({ x, z, r: rad, tall });
  const free = (x, z, rad) => colliders.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + rad);
  const W1 = mat(0xffffff), torchCol = new THREE.Color(theme.torch), accent = new THREE.Color(theme.accent);
  const flame = (x, y, z, s, c = torchCol) => flames.push({ x, y, z, s, c });
  const light = (x, z, c, i, rad, h = 1) => lights.push({ x, z, c, i, r: rad, h });

  const spots = [], bossDoor = [];
  if (theme.out) {
    const ctx = { ...L, theme, mats, group, put, col, free, flame, light, N, TILE, solid, interact, spots, bossDoor, brazier, anvilParts, fountainParts, pillarParts, B, uH }, o = buildOutside(ctx);
    return finish({ beacon: ctx.beacon, ...o }, true);
  }
  // 바닥과 천장
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!solid(x, y)) {
    const wx = (x + 0.5) * TILE, wz = (y + 0.5) * TILE;
    B('floor', wx, wz).add(new THREE.PlaneGeometry(TILE, TILE), W1, { p: [wx, 0, wz], r: [-Math.PI / 2, 0, 0] });
    B('wall', wx, wz).add(new THREE.PlaneGeometry(TILE, TILE), mat(0x8a8a90), { p: [wx, WALL_H, wz], r: [Math.PI / 2, 0, 0] });
  }
  // 벽: 같은 방향으로 이어진 면을 묶어 처리
  const dirs = [[0, -1, 0], [0, 1, Math.PI], [-1, 0, Math.PI / 2], [1, 0, -Math.PI / 2]];
  for (const [dx, dy, ry] of dirs) {
    const horiz = dy !== 0;
    for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
      const at = (k) => (horiz ? [k, a] : [a, k]);
      const isW = (k) => { const [x, y] = at(k); return !solid(x, y) && solid(x + dx, y + dy); };
      if (!isW(b)) continue;
      let e = b; while (isW(e + 1)) e++;
      const len = (e - b + 1) * TILE, c = ((b + e + 1) / 2) * TILE, face = (a + 0.5) * TILE + (horiz ? dy : dx) * TILE / 2;
      const px = horiz ? c : face, pz = horiz ? face : c, nx = -dx, nz = -dy; // 벽 면의 안쪽 법선
      const [tx, ty] = at((b + e) >> 1); const inRoom = rid[ty * N + tx] >= 0, room = rooms[rid[ty * N + tx]];
      put('wall', px, 0, pz, ry, [[new THREE.PlaneGeometry(len, WALL_H), W1, { p: [0, WALL_H / 2, 0] }]]);
      put('stone', px, 0, pz, ry, [
        [box(len + 0.3, 0.42, 0.34), mat(0xd8d4d0), { p: [0, 0.21, 0.02] }], [box(len + 0.2, 0.1, 0.24), mat(0xd8d4d0), { p: [0, 0.47, 0.02] }],
        [box(len + 0.5, 0.26, 0.5), mat(0xc8c4c0), { p: [0, 4.75, 0.02] }], [box(len + 0.4, 0.16, 0.32), mat(0xc8c4c0), { p: [0, 4.54, 0.02] }]]);
      // 벽기둥과 횃불
      const ntile = e - b + 1, step = 3, cnt = Math.floor((ntile - 1) / step); const along = (o) => [px + (horiz ? o : 0), pz + (horiz ? 0 : o)];
      for (let i = 0; i <= cnt && ntile >= 3; i++) {
        const o = (i - cnt / 2) * step * TILE, [qx, qz] = along(o);
        put('stone', qx, 0, qz, ry, [
          [box(0.95, 0.7, 0.62, 0.05), W1, { p: [0, 0.35, 0.1] }], [box(0.7, 3.7, 0.42), W1, { p: [0, 2.5, 0.1] }],
          [box(0.86, 0.22, 0.58, 0.04), W1, { p: [0, 4.36, 0.1] }], [box(0.8, 1.6, 0.5), mat(0xb0aca8), { p: [0, 5.6, 0.1] }]]);
        const lit = inRoom ? (i % 2 === (cnt > 1 ? 1 : 0) || cnt === 0 || (cnt === 1 && i === 0)) : (i % 2 === 0) === (dx + dy > 0);
        if (lit) {
          put('prop', qx, 2.35, qz, ry, torchParts()); const fx = qx + nx * 0.62, fz = qz + nz * 0.62;
          flame(fx, 2.72, fz, 0.62); light(fx, fz, torchCol, 1, 11);
        } else if (inRoom && i < cnt + 1) put('prop', qx, 0, qz, ry, chainParts(r));
        if (i < cnt && inRoom && room.type !== 'start') {
          const [mx, mz] = along(o + step * TILE / 2);
          if (r() < 0.55) put('prop', mx, 0, mz, ry, bannerParts(theme.banner, r));
          else if (r() < 0.5) put('prop', mx, 0, mz, ry, grateParts());
        }
      }
      if (inRoom) for (let k = b; k <= e; k++) { const [x, y] = at(k); spots.push({ x: (x + 0.5) * TILE - nx * 0.15, z: (y + 0.5) * TILE - nz * 0.15, ry, room }); }
    }
  }
  // 방 출입구 아치
  for (const o of rooms) for (const [dx, dy] of dirs) {
    const horiz = dy !== 0, len = horiz ? o.w : o.h; let run = 0;
    for (let k = 0; k <= len; k++) {
      const x = horiz ? o.x + k : dx < 0 ? o.x : o.x + o.w - 1, y = horiz ? (dy < 0 ? o.y : o.y + o.h - 1) : o.y + k;
      const open = k < len && !solid(x + dx, y + dy);
      if (open) { run++; if (o.type === 'boss') bossDoor.push({ x: (x + dx + 0.5) * TILE, z: (y + dy + 0.5) * TILE, horiz, dx, dy }); continue; }
      if (run >= 3 && run <= 5) {
        const mid = k - run / 2, ax = (horiz ? o.x + mid : dx < 0 ? o.x : o.x + o.w) * TILE, az = (horiz ? (dy < 0 ? o.y : o.y + o.h) : o.y + mid) * TILE;
        const wx = ax + dx * 0.3, wz = az + dy * 0.3;
        put('stone', wx, 0, wz, horiz ? 0 : Math.PI / 2, archParts(run * TILE));
        for (const s of [-1, 1]) { const off = s * (run * TILE / 2 - 0.35); col(wx + (horiz ? off : 0), wz + (horiz ? 0 : off), 0.42, true); }
      }
      run = 0;
    }
  }
  // 방 내부
  for (const o of rooms) {
    const X = o.x * TILE, Z = o.y * TILE, w = o.w * TILE, h = o.h * TILE, cx = X + w / 2, cz = Z + h / 2;
    for (const s of [-1, 1]) { // 천장 보
      put('stone', cx, 0, cz + s * h / 5, 0, [[box(w, 0.7, 0.7), mat(0x9a9692), { p: [0, 6.1, 0] }]]);
      put('stone', cx + s * w / 5, 0, cz, 0, [[box(0.6, 0.6, h), mat(0x9a9692), { p: [0, 6.18, 0] }]]);
    }
    const boss = o.type === 'boss';
    const pl = boss ? [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3], [-0.3, 0], [0.3, 0]] : o.w >= 11 || o.type === 'start' ? [[-0.27, -0.25], [0.27, -0.25], [-0.27, 0.25], [0.27, 0.25]] : [];
    for (const [a, b] of pl) {
      const x = cx + a * w, z = cz + b * h; const broken = !boss && r() < 0.22;
      put('stone', x, 0, z, 0, pillarParts(broken ? r.range(1.2, 2.6) : 0)); col(x, z, 0.72, !broken);
      if (broken) rubble(x + r.range(-1.6, 1.6), z + 1.5, 9, 1.2);
    }
    // 달빛 기둥
    if (o.type !== 'treasure') { const sx = cx + (boss ? 0 : r.range(-0.12, 0.12) * w), sz = cz + (boss ? 0 : r.range(-0.12, 0.12) * h); shafts.push({ x: sx, z: sz, r: boss ? 4.2 : 2.6 }); light(sx, sz, accent, boss ? 0.85 : 0.62, boss ? 9 : 6.5, 3); }
    if (boss) {
      put('prop', cx, 0, cz, 0, [[torus(5, 0.05, 4, 64), mat(theme.torch, 0.6, 0, 0.55), { p: [0, 0.0, 0], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.5] }], [torus(3.4, 0.04, 4, 6), mat(theme.torch, 0.6, 0, 0.5), { p: [0, 0, 0], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.5] }]]);
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) brazier(cx + a * w * 0.42, cz + b * h * 0.42);
    } else if (o.type === 'start') {
      put('prop', cx - 3.4, 0, cz, 0.4, anvilParts()); col(cx - 3.4, cz, 0.6); brazier(cx + 3.4, cz - 0.6);
    } else if (o.type === 'shrine') {
      put('stone', cx, 0, cz, 0, fountainParts()); put('prop', cx, 0, cz, 0, [[cyl(1.12, 1.12, 0.04, 28), mat(0x2f9f86, 0.12, 0, 1.1, 0.4), { p: [0, 0.62, 0] }], [cyl(0.36, 0.36, 0.03, 18), mat(0x49d9b4, 0.1, 0, 1.6, 0.3), { p: [0, 1.5, 0] }]]);
      col(cx, cz, 1.4); light(cx, cz, new THREE.Color(0x3fe0b4), 0.9, 8, 0.4); interact.push({ type: 'fountain', x: cx, z: cz, r: 2.5, label: '치유의 샘물 마시기' });
    } else if (o.type === 'treasure') {
      interact.push({ type: 'chest', rare: true, x: cx, z: cz, ry: 0, r: 1.9, label: '보물 상자 열기' }); col(cx, cz, 0.6);
      for (const [a, b] of [[-1.7, -0.6], [1.7, -0.6]]) candles(cx + a, cz + b);
      put('stone', cx, 0, cz, 0, [[box(3, 0.16, 2.4, 0.03), W1, { p: [0, 0.02, 0] }]]);
    } else if (r() < 0.5) {
      const x = cx, z = cz, ry = r() < 0.5 ? 0 : Math.PI / 2; put('stone', x, 0, z, ry, coffinParts(r)); col(x + Math.sin(ry) * 0.7, z + Math.cos(ry) * 0.7, 0.68); col(x - Math.sin(ry) * 0.7, z - Math.cos(ry) * 0.7, 0.68); candles(x + 1.1, z + 1.1);
    } else brazier(cx, cz);
    if (['combat', 'shrine'].includes(o.type) && r() < 0.6) { const s = r.pick(spots.filter((q) => q.room === o)); if (s && free(s.x, s.z, 0.9)) { interact.push({ type: 'chest', x: s.x, z: s.z, ry: s.ry, r: 1.8, label: '상자 열기' }); col(s.x, s.z, 0.55); } }
    // 벽가 소품
    const mine = spots.filter((q) => q.room === o); const cnt = boss ? 8 : o.type === 'start' ? 4 : 9;
    for (let i = 0; i < cnt; i++) {
      const s = r.pick(mine); if (!s || !free(s.x, s.z, 0.75)) continue; const k = r();
      if (boss || k < 0.16) { put('stone', s.x, 0, s.z, s.ry, statueParts()); col(s.x, s.z, 0.6); }
      else if (k < 0.42) { put('prop', s.x, 0, s.z, r() * 6, barrelParts()); col(s.x, s.z, 0.42); if (r() < 0.5) { put('prop', s.x + 0.1, 0.98, s.z, 1, barrelParts(0.6)); } }
      else if (k < 0.64) { put('prop', s.x, 0, s.z, r.range(-0.3, 0.3) + s.ry, crateParts(0.85)); col(s.x, s.z, 0.58); if (r() < 0.6) put('prop', s.x, 0.86, s.z, s.ry + 0.5, crateParts(0.55)); }
      else if (k < 0.8) { bones(s.x, s.z); }
      else if (k < 0.9) candles(s.x, s.z); else rubble(s.x, s.z, 8, 0.8);
    }
    for (let i = 0; i < 5; i++) { const x = r.range(X + 1.5, X + w - 1.5), z = r.range(Z + 1.5, Z + h - 1.5); if (free(x, z, 0.5)) (r() < 0.45 ? bones : rubble)(x, z, 4, 0.7); }
  }
  // 복도 잔해
  for (let i = 0; i < 90; i++) { const x = r.int(1, N - 2), y = r.int(1, N - 2); if (grid[y * N + x] === 2 && rid[y * N + x] < 0) rubble((x + r()) * TILE, (y + r()) * TILE, 4, 0.6); }

  function rubble(x, z, n, sp) { if (solid(Math.floor(x / TILE), Math.floor(z / TILE))) return; for (let i = 0; i < n; i++) { const s = r.range(0.06, 0.2), g = new THREE.IcosahedronGeometry(s, 0); put('stone', x + r.range(-sp, sp), s * 0.35, z + r.range(-sp, sp), r() * 6, [[g, W1, { r: [r() * 6, r() * 6, 0], s: [1.3, 0.7, 1] }]]); } }
  function bones(x, z) {
    const l = [[ball(0.12, 10, 8), P.bone, { p: [0, 0.1, 0], s: [1, 1, 1.15] }], [ball(0.034, 6, 5), P.black, { p: [0.045, 0.11, 0.115] }], [ball(0.034, 6, 5), P.black, { p: [-0.045, 0.11, 0.115] }]];
    for (let i = 0; i < 5; i++) l.push([limb(0.028, 0.026, r.range(0.25, 0.4), 5), i % 2 ? P.bone : P.boneDark, { p: [r.range(-0.4, 0.4), 0.035, r.range(-0.4, 0.4)], r: [Math.PI / 2, r() * 6, 0] }]);
    put('prop', x, 0, z, r() * 6, l);
  }
  function candles(x, z) { const l = []; for (let i = 0; i < 5; i++) { const a = i * 1.3, d = i ? 0.17 : 0, h = r.range(0.1, 0.34); l.push([cyl(0.036, 0.044, h, 8), P.wax, { p: [Math.cos(a) * d, h / 2, Math.sin(a) * d] }]); flame(x + Math.cos(a) * d, h + 0.05, z + Math.sin(a) * d, 0.11); } put('prop', x, 0, z, 0, l); light(x, z, torchCol, 0.42, 5, 0.4); }
  function brazier(x, z) {
    const l = [[lathe([[0.05, 0.62], [0.3, 0.68], [0.46, 0.86], [0.5, 1.02], [0.44, 1.02], [0.36, 0.88], [0.01, 0.84]], 16), P.darkIron], [torus(0.49, 0.035, 6, 20), P.iron, { p: [0, 1.0, 0], r: [Math.PI / 2, 0, 0] }], [ball(0.36, 10, 6), mat(0xff5a1a, 0.9, 0, 1.6), { p: [0, 0.88, 0], s: [1, 0.35, 1] }]];
    for (let i = 0; i < 3; i++) { const a = i * 2.094; l.push([cyl(0.035, 0.035, 1.05, 6), P.iron, { p: [Math.cos(a) * 0.36, 0.45, Math.sin(a) * 0.36], r: [Math.sin(a) * -0.35, 0, Math.cos(a) * 0.35] }]); }
    put('prop', x, 0, z, 0, l); col(x, z, 0.55); flame(x, 1.02, z, 1.15); light(x, z, torchCol, 1.25, 12, 0.8);
  }

  return finish({});
  function finish(extra, bright = false) {
    for (const [k, b] of chunks) {
      const kind = k.split('|')[0], m = new THREE.Mesh(b.build(), mats[kind]);
      m.castShadow = kind === 'prop' || kind === 'stone'; m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m);
    }
    const bake = bakeLight(grid, lights, solid, bright);
    return { ...L, theme, group, colliders, interact, flames, shafts, bossDoor, solid, ...bake, spots, ...extra,
      dispose() { extra.free?.(); group.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.material?.isShaderMaterial) o.material.dispose(); }); bake.lm.dispose(); bake.ld.dispose(); } };
  }
}

// 횃불 → 탑다운 라이트맵. 격자 광선으로 벽 너머 빛샘을 막는다.
function bakeLight(grid, lights, solid, bright) {
  const S = N * 4, cell = WORLD / S, col = new Float32Array(S * S * 4), dir = new Float32Array(S * S * 4), wsum = new Float32Array(S * S);
  const open = new Uint8Array(S * S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) open[y * S + x] = !bright && solid(x >> 2, y >> 2) ? 0 : 1;
  for (const l of lights) {
    const x0 = Math.max(0, Math.floor((l.x - l.r) / cell)), x1 = Math.min(S - 1, Math.ceil((l.x + l.r) / cell)), y0 = Math.max(0, Math.floor((l.z - l.r) / cell)), y1 = Math.min(S - 1, Math.ceil((l.z + l.r) / cell));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!open[y * S + x]) continue; const wx = (x + 0.5) * cell, wz = (y + 0.5) * cell, dx = l.x - wx, dz = l.z - wz, d = Math.hypot(dx, dz); if (d > l.r) continue;
      let vis = 0; for (let k = -1; k <= 1; k++) { // 부드러운 그림자용 3개 광선
        const ox = l.x - (dz / (d || 1)) * k * 0.45, oz = l.z + (dx / (d || 1)) * k * 0.45; const n = Math.ceil(d / 0.4); let ok = 1;
        for (let i = 1; i < n; i++) { const t = i / n; if (!open[clamp(Math.floor((wz + (oz - wz) * t) / cell), 0, S - 1) * S + clamp(Math.floor((wx + (ox - wx) * t) / cell), 0, S - 1)]) { ok = 0; break; } } vis += ok / 3;
      }
      const f = (1 - (d / l.r) ** 2) ** 2, I = l.i * vis * f * 5.2 / (d * d * 0.55 + 2.6 * l.h + 0.8); if (I <= 0) continue; const j = (y * S + x) * 4;
      col[j] += l.c.r * I; col[j + 1] += l.c.g * I; col[j + 2] += l.c.b * I; dir[j] += dx * I; dir[j + 1] += dz * I; wsum[y * S + x] += I;
    }
  }
  for (let i = 0; i < S * S; i++) { const k = 1 / (1 + Math.max(col[i * 4], col[i * 4 + 1], col[i * 4 + 2]) * 0.16); for (let q = 0; q < 3; q++) col[i * 4 + q] *= k; if (wsum[i] > 0) { dir[i * 4] /= wsum[i]; dir[i * 4 + 1] /= wsum[i]; } }
  // 벽에 가까울수록 어두운 환경 차폐
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let o = 0; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) o += open[clamp(y + b, 0, S - 1) * S + clamp(x + a, 0, S - 1)]; col[(y * S + x) * 4 + 3] = 0.3 + 0.7 * Math.min(1, o / 49); }
  // 벽 안쪽 텍셀로 값을 번지게 해 경계의 검은 테두리를 없앤다
  for (let it = 0; it < 3; it++) { const src = open.slice(); for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) { const i = y * S + x; if (src[i]) continue; let n = 0; const c = [0, 0, 0, 0], e = [0, 0]; for (const k of [i - 1, i + 1, i - S, i + S]) if (src[k]) { n++; for (let q = 0; q < 4; q++) c[q] += col[k * 4 + q]; e[0] += dir[k * 4]; e[1] += dir[k * 4 + 1]; } if (n) { for (let q = 0; q < 4; q++) col[i * 4 + q] = c[q] / n; dir[i * 4] = e[0] / n; dir[i * 4 + 1] = e[1] / n; open[i] = 1; } } }
  const tex = (a) => { const h = new Uint16Array(a.length); for (let i = 0; i < a.length; i++) h[i] = THREE.DataUtils.toHalfFloat(a[i]); const t = new THREE.DataTexture(h, S, S, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  return { lm: tex(col), ld: tex(dir) };
}

// ── 부품 모델 ─────────────────────────────────────────
const S1 = () => mat(0xffffff);
const torchParts = () => [[box(0.2, 0.5, 0.08, 0.02), P.darkIron, { p: [0, 0, 0.34] }], [cyl(0.03, 0.03, 0.42, 7), P.iron, { p: [0, 0.02, 0.48], r: [1.05, 0, 0] }], [cyl(0.05, 0.035, 0.5, 8), P.woodDark, { p: [0, 0.12, 0.6], r: [0.12, 0, 0] }], [cyl(0.13, 0.07, 0.17, 10, true), P.iron, { p: [0, 0.36, 0.62] }], [torus(0.13, 0.018, 5, 14), P.iron, { p: [0, 0.44, 0.62], r: [Math.PI / 2, 0, 0] }], [ball(0.1, 8, 6), mat(0xff6a20, 0.9, 0, 1.8), { p: [0, 0.38, 0.62] }]];
const chainParts = (r) => { const l = [[torus(0.09, 0.02, 5, 12), P.iron, { p: [0, 3.5, 0.36] }]], n = r.int(5, 11); for (let i = 0; i < n; i++) l.push([torus(0.052, 0.014, 3, 6), i % 3 ? P.iron : P.rust, { p: [0, 3.38 - i * 0.092, 0.38], r: [0, i % 2 ? Math.PI / 2 : 0, 0], s: [1, 1.35, 1] }]); l.push([torus(0.085, 0.022, 5, 12), P.rust, { p: [0, 3.34 - n * 0.092, 0.38], r: [0, 0.5, 0] }]); return l; };
function bannerParts(color, r) {
  const g = new THREE.PlaneGeometry(1.5, 2.9, 10, 14), a = g.attributes.position; const ph = r() * 6;
  for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), k = (1.45 - y) / 2.9; a.setZ(i, 0.2 + Math.sin(x * 7 + ph) * 0.05 * (0.4 + k) + k * 0.05); if (y < -1.4) a.setY(i, y + (Math.abs(Math.abs(x) - 0.38) < 0.2 ? -0.22 : 0.05 + r() * 0.16)); }
  g.computeVertexNormals(); const e = mat(0xb07a2c, 0.5, 0.75);
  return [[g, mat(color, 0.95), { p: [0, 2.75, 0] }], [cyl(0.035, 0.035, 1.8, 7), P.iron, { p: [0, 4.22, 0.2], r: [0, 0, Math.PI / 2] }], [ball(0.06, 7, 6), P.gold, { p: [-0.92, 4.22, 0.2] }], [ball(0.06, 7, 6), P.gold, { p: [0.92, 4.22, 0.2] }],
    [torus(0.33, 0.025, 4, 26), e, { p: [0, 3.0, 0.27] }], [cone(0.1, 0.62, 4), e, { p: [0, 3.05, 0.28], s: [1, 1, 0.3] }], [box(0.44, 0.05, 0.03), e, { p: [0, 2.86, 0.28] }]];
}
const grateParts = () => { const l = [[box(1.5, 0.12, 0.2), P.darkIron, { p: [0, 1.3, 0.06] }], [box(1.5, 0.12, 0.2), P.darkIron, { p: [0, 2.9, 0.06] }], [box(1.4, 1.55, 0.02), P.black, { p: [0, 2.1, 0.02] }]]; for (let i = -3; i <= 3; i++) l.push([cyl(0.032, 0.032, 1.6, 6), P.rust, { p: [i * 0.21, 2.1, 0.1] }]); return l; };
function archParts(w) {
  const s = new THREE.Shape(), a = w / 2 - 0.7, h = 2.7; s.moveTo(-w / 2, 0); s.lineTo(-w / 2, WALL_H); s.lineTo(w / 2, WALL_H); s.lineTo(w / 2, 0); s.lineTo(a, 0); s.lineTo(a, h); s.quadraticCurveTo(a, h + 1.55, 0, h + 2.45); s.quadraticCurveTo(-a, h + 1.55, -a, h); s.lineTo(-a, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.7, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1, curveSegments: 14 }); g.translate(0, 0, -0.35); const l = [[g, S1()]];
  for (const k of [-1, 1]) l.push([box(0.92, 0.6, 1.1, 0.05), S1(), { p: [k * (a + 0.33), 0.3, 0] }], [box(0.9, 0.24, 1.06, 0.05), S1(), { p: [k * (a + 0.33), h, 0] }]);
  l.push([box(0.5, 0.75, 0.95, 0.06), S1(), { p: [0, h + 2.42, 0] }]); return l;
}
function pillarParts(brk) {
  const l = [[box(1.4, 0.3, 1.4, 0.05), S1(), { p: [0, 0.15, 0] }], [lathe([[0.62, 0.3], [0.64, 0.4], [0.56, 0.5], [0.5, 0.56], [0.52, 0.64], [0.44, 0.74]], 20), S1()]]; const top = brk || 4.9;
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; l.push([cyl(0.15, 0.16, top - 0.7 - (brk ? (i % 3) * 0.17 : 0), 7), S1(), { p: [Math.cos(a) * 0.3, 0.7 + (top - 0.7 - (brk ? (i % 3) * 0.17 : 0)) / 2, Math.sin(a) * 0.3] }]); }
  l.push([cyl(0.36, 0.37, top - 0.8, 14), S1(), { p: [0, 0.7 + (top - 0.8) / 2, 0] }]);
  if (!brk) l.push([lathe([[0.42, 4.7], [0.5, 4.8], [0.46, 4.88], [0.6, 5.1], [0.74, 5.3], [0.74, 5.42]], 20), S1()], [box(1.55, 1.1, 1.55, 0.05), S1(), { p: [0, 5.95, 0] }], [torus(0.46, 0.05, 6, 20), S1(), { p: [0, 2.7, 0], r: [Math.PI / 2, 0, 0] }]);
  return l;
}
const barrelParts = (s = 1) => { const m = (g, a, o = {}) => [g, a, { p: (o.p ?? [0, 0, 0]).map((v) => v * s), r: o.r, s }]; return [m(lathe([[0.01, 0], [0.31, 0], [0.38, 0.28], [0.4, 0.5], [0.38, 0.72], [0.31, 0.98], [0.29, 0.98], [0.28, 0.92], [0.01, 0.92]], 16), P.wood), ...[0.14, 0.36, 0.64, 0.86].map((y) => m(torus(0.335 + 0.055 * (1 - Math.abs(y - 0.5) * 2), 0.018, 5, 18), P.darkIron, { p: [0, y, 0], r: [Math.PI / 2, 0, 0] }))]; };
const crateParts = (s) => { const l = [[box(s * 0.94, s * 0.94, s * 0.94), P.woodDark, { p: [0, s / 2, 0] }]], t = s * 0.12; for (const a of [-1, 1]) for (const b of [-1, 1]) { const q = s / 2 - t / 2; l.push([box(t, s, t), P.wood, { p: [a * q, s / 2, b * q] }], [box(s - t * 2, t, t), P.wood, { p: [0, s / 2 + a * q, b * q] }], [box(t, t, s - t * 2), P.wood, { p: [a * q, s / 2 + b * q, 0] }]); } for (const k of [-1, 1]) l.push([box(t * 0.9, s * 1.08, t * 0.5), P.wood, { p: [0, s / 2, k * (s / 2 - t * 0.3)], r: [0, 0, 0.78] }]); return l; };
const coffinParts = (r) => [[box(1.5, 0.22, 2.9, 0.04), S1(), { p: [0, 0.1, 0] }], [box(1.15, 0.72, 2.5, 0.04), S1(), { p: [0, 0.52, 0] }], [box(1.36, 0.17, 2.76, 0.05), S1(), { p: [r.range(-0.2, 0.2), 0.96, 0.05], r: [0, r.range(-0.12, 0.12), 0] }], [ball(0.15, 10, 8), S1(), { p: [0, 1.08, -0.85] }], [box(0.46, 0.13, 1.1, 0.06), S1(), { p: [0, 1.08, -0.05] }]];
const fountainParts = () => [[lathe([[1.6, 0], [1.6, 0.16], [1.4, 0.2], [1.3, 0.6], [1.42, 0.72], [1.4, 0.8], [1.18, 0.8], [1.14, 0.5], [0.01, 0.5]], 28), S1()], [lathe([[0.3, 0.5], [0.2, 0.7], [0.15, 1.1], [0.2, 1.3], [0.46, 1.45], [0.5, 1.56], [0.4, 1.56], [0.3, 1.46], [0.01, 1.46]], 20), S1()], [cone(0.1, 0.5, 8), S1(), { p: [0, 1.7, 0] }]];
const statueParts = () => [[box(1, 0.6, 1, 0.05), S1(), { p: [0, 0.3, 0] }], [box(0.86, 0.16, 0.86, 0.04), S1(), { p: [0, 0.68, 0] }], [lathe([[0.36, 0.75], [0.3, 1.2], [0.22, 1.7], [0.3, 2.1], [0.27, 2.32], [0.1, 2.42]], 14), S1(), { s: [1, 1, 0.8] }], [ball(0.15, 12, 9), S1(), { p: [0, 2.56, 0.03], s: [1, 1.2, 1.05] }], [lathe([[0.24, 2.3], [0.21, 2.6], [0.12, 2.8], [0.01, 2.84]], 14), S1(), { p: [0, 0, -0.04] }], [limb(0.11, 0.08, 0.5), S1(), { p: [0.31, 2.18, 0], r: [-0.5, 0, 0.05] }], [limb(0.11, 0.08, 0.5), S1(), { p: [-0.31, 2.18, 0], r: [-0.5, 0, -0.05] }], [limb(0.075, 0.07, 0.36), S1(), { p: [0.31, 1.75, 0.24], r: [-1.2, -0.9, 0] }], [limb(0.075, 0.07, 0.36), S1(), { p: [-0.31, 1.75, 0.24], r: [-1.2, 0.9, 0] }], [box(0.1, 1.15, 0.035), S1(), { p: [0, 1.25, 0.46] }], [box(0.36, 0.06, 0.07), S1(), { p: [0, 1.84, 0.46] }]];
const anvilParts = () => [[cyl(0.36, 0.42, 0.55, 12), P.woodDark, { p: [0, 0.27, 0] }], [box(0.34, 0.16, 0.3, 0.03), P.iron, { p: [0, 0.62, 0] }], [box(0.2, 0.16, 0.2, 0.03), P.iron, { p: [0, 0.75, 0] }], [box(0.62, 0.17, 0.3, 0.03), P.steel, { p: [0, 0.9, 0] }], [cone(0.13, 0.4, 10), P.steel, { p: [0.48, 0.92, 0], r: [0, 0, -Math.PI / 2], s: [1, 1, 1] }], [cyl(0.02, 0.02, 0.45, 6), P.wood, { p: [-0.05, 1.03, 0.05], r: [Math.PI / 2, 0, 0.5] }], [box(0.12, 0.1, 0.2, 0.02), P.darkIron, { p: [-0.16, 1.05, 0.22], r: [0, 0.5, 0] }]];

export function chestGeo() {
  const b = new Builder(); b.add(box(1, 0.46, 0.64, 0.03), P.wood, { p: [0, 0.25, 0] }); for (const x of [-0.4, 0, 0.4]) b.add(box(0.1, 0.5, 0.68), P.gold, { p: [x, 0.25, 0] }); b.add(box(1.04, 0.08, 0.68), P.darkIron, { p: [0, 0.05, 0] });
  b.add(box(0.86, 0.02, 0.5), mat(0xffb648, 0.5, 0.6, 1.4), { p: [0, 0.482, 0] }); const base = b.build();
  b.add(new THREE.CylinderGeometry(0.33, 0.33, 1, 16, 1, false, 0, Math.PI), P.wood, { r: [0, 0, Math.PI / 2], p: [0, 0, 0.32] }); for (const x of [-0.4, 0, 0.4]) b.add(new THREE.CylinderGeometry(0.35, 0.35, 0.1, 16, 1, false, 0, Math.PI), P.gold, { r: [0, 0, Math.PI / 2], p: [x, 0, 0.32] });
  b.add(box(0.18, 0.2, 0.08, 0.02), P.gold, { p: [0, -0.02, 0.67] }); const lid = b.build();
  return { base, lid };
}
