import './style.css';
import * as THREE from 'three';
import { bakeTextures } from './textures.js';
import { initMaterials, makeEnv, G, ENV, T } from './materials.js';
import { Post } from './post.js';
import { FX } from './fx.js';
import { UI } from './ui.js';
import { Game } from './game.js';
import * as items from './items.js';
import { WEAPONS, wdef, ELEMENTS } from './weapons.js';
import { audio } from './audio.js';
import { Story, arrival } from './story.js';
import { isOut, label, outNo, LAST, DEPTH } from './journey.js';
import { clamp } from './util.js';
import { loadGround } from './terrain.js';
import { LITE, MOBILE, loadTextures, Blobs } from './lite.js';
import { initTouch, isTouch, setTouch, fullscreen } from './touch.js';

const $ = (i) => document.getElementById(i), KEY = 'emberdeep-1', Q = new URLSearchParams(location.search);
if (Q.has('touch') || MOBILE) setTouch(true);
const { makeItem } = items;
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장 불가 환경 */ } } };
// 지하가 30층이던 때의 저장: 지상에 있었으면 같은 지역으로, 지하 11번째 층부터는 바깥 첫 지역으로 옮긴다. 장비와 레벨은 그대로 둔다
const depth10 = (s) => { if (s.d10) return s; s.d10 = 1; const m = (f) => (f > 30 ? f - 20 : Math.min(f, DEPTH + 1)); if (s.floor > DEPTH) { for (const k of Object.keys(s.seen ?? {})) if (k[0] === 'z') delete s.seen[k]; } s.floor = m(s.floor); s.best = Math.max(s.floor, m(s.best ?? 1)); return s; };
const fresh = () => { const w = { ...makeItem(1, 0, 'weapon'), kind: 'sword', name: '낡은 장검', atk: 12 }; return { v: 1, d10: 1, lvl: 1, xp: 0, gold: 60, stones: 3, potions: 3, floor: 1, best: 1, inv: [], eq: { weapon: w, helm: null, armor: { ...makeItem(1, 0, 'armor'), name: '낡은 사슬 갑옷', def: 9, hp: 14 }, ring: null } }; };
const saved = store.get(KEY), opt = { q: 'auto', vol: 0.7, sens: 1, fps: false, easy: true, ...store.get(KEY + '-opt') };
// 처음 20종은 바로 써 볼 수 있도록 한 번만 지급 (기존 저장 데이터 포함). 나머지 50종은 던전에서 얻는다
const withKit = (s) => { if ((s.kit ?? 0) < 3) { s.kit = 3; for (const k of Object.keys(WEAPONS).slice(0, 20)) if (s.eq.weapon?.kind !== k && !s.inv.some((i) => i.kind === k)) s.inv.push({ ...makeItem(s.floor, 0, 'weapon', k), keep: 1 }); } return s; };
// ?stage=11 처럼 열면 저장하지 않고 그 단계부터 체험한다 (11 = 지상 첫 구역)
const trial = Math.min(400, Math.max(0, Math.floor(+Q.get('stage')) || 0));
const trialSave = (f) => { const s = fresh(), up = (slot, k) => Object.assign(makeItem(f, 3, slot, k), { plus: 8 }); return { ...s, lvl: 1 + f * 2, gold: Math.round(500 * 1.28 ** (f - 1)), stones: 60, potions: 5, floor: f, eq: { weapon: up('weapon', 'sword'), helm: up('helm'), armor: up('armor'), ring: up('ring') }, seen: { intro: f > 1 } }; };
let save = withKit(trial ? trialSave(trial) : saved?.v === 1 ? depth10(saved) : fresh()), story, hemi, mode = 'load', game, ui, post, renderer, fx, sun;
const tick = () => new Promise((r) => setTimeout(r, 30));

// ── 화질: 해상도를 단계적으로 조절해 프레임을 지킨다 ──
// 저사양 렌더링: 휴대폰은 기본, PC는 '낮음'이거나 너무 느렸거나 지난 실행이 두 번 연달아 멈췄을 때
const crashed = store.get(KEY + '-b') ?? 0;
LITE.on = Q.has('lite') || (MOBILE ? opt.q !== 'high' || crashed > 0 : opt.q === 'low' || (opt.q === 'auto' && opt.lite) || crashed > 1) && !Q.has('full');
const L = LITE.on, res = { scale: L ? (crashed ? 0.6 : 0.8) : 1, t: 0, n: 0, good: 0, cap: 1, wait: 1 };
const PRE = L ? { auto: [1.35, 0, 0], high: [1.5, 0, 0], mid: [1, 0, 0], low: [0.75, 0, 0] } : { auto: [1.5, 4, 2048], high: [2, 4, 2048], mid: [1, 2, 1024], low: [0.7, 0, 1024] };
function applyQ() { const [dpr, smp] = PRE[opt.q]; post.samples = res.scale < 0.65 ? 0 : res.scale < 0.85 ? Math.min(2, smp) : smp; const pr = Math.min(devicePixelRatio || 1, dpr) * res.scale; renderer.setSize(innerWidth, innerHeight, false); post.resize(innerWidth * pr, innerHeight * pr); game.camera.aspect = innerWidth / innerHeight; game.camera.updateProjectionMatrix(); fx.uH.value = post.main.height * 0.95; }
// 0.7초마다 평균을 재서, 느리면 목표에 맞는 해상도로 한 번에 내린다
function adapt(ms) {
  if (opt.q !== 'auto' || document.hidden || ms > 1500 || loading) return; if (res.wait > 0) { res.wait -= ms / 1000; res.t = res.n = 0; return; }
  res.t += ms; if (++res.n < 6 || res.t < 700) return; const a = res.t / res.n, min = L ? 0.42 : 0.5; res.t = res.n = 0;
  if (a > 20.5 && res.scale > min) { res.cap = Math.max(min, res.scale * 0.97); res.scale = Math.max(min, res.scale * clamp(Math.sqrt(17 / a), 0.6, 0.92)); res.good = 0; res.wait = 0.25; applyQ(); }
  else if (a > 34 && !L && !Q.has('dev') && !opt.lite) { opt.lite = true; store.set(KEY + '-opt', opt); if (mode === 'title') location.reload(); else ui.toast('다음 실행부터 가벼운 그래픽으로 켜집니다', '#ffd9a0'); }
  else if (a < 17.6 && res.scale < res.cap - 0.04) { if (++res.good > 6) { res.good = 0; res.scale = Math.min(res.cap, res.scale * 1.12); res.wait = 0.25; applyQ(); } } else res.good = 0;
}
let loading = true, blobs;

async function boot() {
  if (!Q.has('dev')) store.set(KEY + '-b', crashed + 1); const cv = $('c'); renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance', stencil: false }); renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = !L; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.setClearColor(0x0b0d14); renderer.info.autoReset = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(59, innerWidth / innerHeight, 0.15, L ? 62 : 80); await tick();
  const mats = initMaterials(L ? await loadTextures() : bakeTextures(renderer, renderer.capabilities.maxTextureSize < 8192 || Q.has('small') ? 1024 : 2048)); if (!L) { scene.environment = ENV.map = ENV.in = makeEnv(renderer); ENV.out = makeEnv(renderer, true); scene.environmentIntensity = 0.42; } await tick();
  sun = new THREE.DirectionalLight(0x8fa8dc, 0.5); sun.castShadow = !L; const S = sun.shadow, sz = PRE[opt.q][2] || 512; S.mapSize.set(sz, sz); Object.assign(S.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 40 }); S.bias = -0.0006; S.normalBias = 0.045; S.radius = 2.5; scene.add(sun, sun.target); hemi = new THREE.HemisphereLight(0x8490a4, 0x3a2c22, 0.26); scene.add(hemi); if (L) blobs = new Blobs(scene);
  post = new Post(renderer); fx = new FX(scene); ui = new UI(); game = new Game(scene, camera, fx, ui, mats, save); ui.g = game; game.sun = sun; story = game.story = new Story(game); game.onLevel = place; hooks(); applyQ(); let last = performance.now(); const b = $('b-start');
  const loop = (now) => { requestAnimationFrame(loop); const ms = now - last; if (loading && ms < 110) return; // 불러오는 동안은 그리는 횟수를 줄여 빨리 끝낸다
    last = now; frame(clamp(ms / 1000, 0, 0.05), ms); }; requestAnimationFrame(loop);
  await enter(save.floor, true);
  b.disabled = false; b.textContent = trial ? `${label(trial)} 체험하기` : saved ? `${label(save.floor)}에서 이어하기` : '이야기 시작'; $('b-new').hidden = !saved || !!trial; setTimeout(() => store.set(KEY + '-b', 0), 4000);
  if (Q.has('dev')) window.dbg = { tick: (dt) => tc.tick(dt), story, playScene, place, THREE, T, LITE, loadGround, game, ui, renderer, post, fx, scene, camera, frame, setMode: (m) => (mode = m), start, G, res, applyQ, WEAPONS, wdef, ELEMENTS, items };
}
// 처음에는 던전과 기사만 만들어 제목 화면을 먼저 띄우고, 몬스터는 화면을 그리는 틈틈이 만든다
async function enter(floor, first) {
  const f = $('fade'), b = $('b-start'), say = (v) => { const t = `${Math.round(v * 100)}%`; if (first && mode === 'title') b.textContent = `불러오는 중 ${t}`; else f.textContent = first ? `던전을 짓는 중 ${t}` : `${label(floor)}${isOut(floor) ? '으로 떠나는' : '으로 올라가는'} 중 ${t}`; };
  loading = true; mode = 'load'; say(0); f.classList.toggle('lt', !first && floor === DEPTH + 1); f.style.opacity = 1; const prev = $('title').hidden ? 'play' : 'title'; await new Promise((r) => setTimeout(r, first ? 30 : 480)); save.floor = floor; if (isOut(floor)) await loadGround(); const it = game.loadSteps(floor); it.next(); persist(); shadow();
  // 첫 프레임 끊김을 막기 위해 셰이더를 미리 컴파일. 숨겨 둔 이펙트까지 한 번 그린다
  const warm = async () => { const hid = []; game.scene.traverse((o) => { if (!o.visible) { hid.push(o); o.visible = true; } }); await renderer.compileAsync(game.scene, game.camera).catch(() => {}); post.render(game.scene, game.camera); hid.forEach((o) => (o.visible = false)); };
  if (first) { game.updateCamera(0, true); await warm(); game.update(0.016, 'title'); mode = 'title'; f.style.opacity = 0; }
  for (let t = performance.now(), s = it.next(); !s.done; s = it.next()) if (performance.now() - t > (first ? 30 : 45)) { say(s.value); await new Promise((r) => { const to = setTimeout(r, 120); requestAnimationFrame(() => setTimeout(() => { clearTimeout(to); r(); }, 0)); }); t = performance.now(); }
  if (!first) { game.camera.position.set(game.p.x, 2, game.p.z); await warm(); game.update(0.016, prev); mode = prev; } if (mode === 'play') arrive(); f.style.opacity = 0; loading = false; res.wait = 1; res.t = res.n = 0;
}
function persist() { if (!trial) store.set(KEY, save); }
// 장면을 보여 주는 동안 조작과 화면 표시를 멈춘다
async function playScene(id) { if (!id) return; mode = 'cut'; game.keys = {}; game.press = {}; tc.reset(); $('hud').hidden = true; await story.play(id); $('hud').hidden = false; if (mode === 'cut') mode = 'play'; game.cam.yaw = game.p.yaw; game.cam.pitch = 0.18; game.cam.x = game.p.x; game.cam.z = game.p.z; }
// 엔딩: 이야기가 끝난 뒤 지금까지의 기록을 보여 주고 자유 여행으로 잇는다
async function ending() {
  const d = game.d; await playScene('finale'); (save.seen ??= {}).end = 1; persist(); if (game.d !== d) return; mode = 'end'; $('hud').hidden = true; document.exitPointerLock?.(); const n = Object.values(save.bk ?? {}).reduce((a, b) => a + b, 0), k = Object.keys(save.bk ?? {}).length;
  $('end-s').innerHTML = [['오른 높이', `${label(1)}에서 ${label(save.floor)}까지`], ['켠 봉화', '6개 모두'], ['쓰러뜨린 적', `${n.toLocaleString()}마리, ${k}종`], ['기사의 레벨', save.lvl]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''); $('end').hidden = false; audio.play('legend');
  await new Promise((r) => { $('b-end').onclick = r; }); $('end').hidden = true; $('hud').hidden = false; game.final = false; mode = 'play'; grab(); ui.toast('이제 자유롭게 여행하세요. 빛기둥이 다음 지역으로 이어집니다', '#ffd9a0');
}
function arrive() { if (Q.has('dev') && !Q.has('story')) return; const id = arrival(save, game.floor); persist(); return playScene(id); }
// 층이나 지역에 맞는 햇빛, 안개, 하늘빛, 소리
function place(d) {
  const t = d.theme, o = t.out, u = post.out.uniforms; G.uFogD.value = o ? t.fogD : 0.034; sun.color.set(o ? t.sunC : t.sun); sun.intensity = o ? t.si : 0.5; const h = o ? t.hemi : [0x8490a4, 0x3a2c22, L ? 0.7 : 0.26]; hemi.color.set(h[0]); hemi.groundColor.set(h[1]); hemi.intensity = h[2] * (o && L ? 2.5 : 1); game.lamp.intensity = o ? t.lamp : 5; u.vig.value = o ? 0.45 : 0.72; u.sat.value = o ? 0.9 : 1.12;
  if (!L) { ENV.map = o ? ENV.out : ENV.in; game.scene.environment = ENV.map; game.scene.environmentIntensity = o ? t.env : 0.42; } const c = game.camera; c.far = o ? 420 : L ? 62 : 80; c.updateProjectionMatrix(); const s = sun.shadow.camera, w = o ? 21 : 13; if (s.right !== w) { Object.assign(s, { left: -w, right: w, top: w, bottom: -w, far: o ? 90 : 40 }); s.updateProjectionMatrix(); } audio.place(o ? t : null); renderer.setClearColor(o ? t.hor : 0x0b0d14);
}
let sf = 0;
function shadow() { if (LITE.on) return; const M = renderer.shadowMap; M.autoUpdate = !game.d.theme.out; if (!M.autoUpdate) { if (sf++ & 1) return; M.needsUpdate = true; } // 지상은 두 프레임마다 그린다
  // 그림자 맵을 텍셀 단위로 이동시켜 가장자리 떨림을 없앤다
  const p = game.p, o = game.d.theme.out, st = (o ? 42 : 26) / sun.shadow.mapSize.x, L = o ? sun.position.copy(game.d.sunDir) : sun.position.set(5, 17, 3.5), len = L.length(), z = L.clone().divideScalar(len), x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x), c = new THREE.Vector3(p.x, 0, p.z); const a = Math.round(c.dot(x) / st) * st, b = Math.round(c.dot(y) / st) * st, d = c.dot(z); c.copy(x).multiplyScalar(a).addScaledVector(y, b).addScaledVector(z, d); sun.target.position.copy(c); sun.position.copy(c).addScaledVector(z, o ? 45 : 20); sun.target.updateMatrixWorld();
}
let fc = 0, ft = 0;
function frame(dt, ms = 16) {
  if (mode === 'load') return; if (mode === 'pause' || mode === 'bag') { if (!frame.once) { post.render(game.scene, game.camera); frame.once = true; } return; } frame.once = false;
  G.uTime.value = (G.uTime.value + dt) % 3600; if (mode === 'play') tc.tick(dt); game.update(dt, mode === 'end' ? 'title' : mode); if (mode === 'load') return; story.follow(dt); game.d.tick?.(game.camera); shadow(); blobs?.update(game); if (mode === 'play') ui.update(game, dt); const u = post.out.uniforms, low = mode === 'play' && !game.p.dead ? Math.max(0, 0.3 - game.p.hp / game.p.s.hp) * 1.6 : 0; u.hurt.value = Math.min(0.75, ui.hurt * 0.55 + low); u.heal.value = ui.heal * 0.5; post.render(game.scene, game.camera); adapt(ms);
  if (opt.fps && (ft += ms, ++fc >= 30)) { $('fps').textContent = `${Math.round(1000 * fc / ft)} FPS, 렌더 해상도 ${post.main.width}×${post.main.height}`; fc = ft = 0; }
}

// ── 입력 ────────────────────────────────────
// 평소에는 커서가 보이고 우클릭을 누른 채 끌면 시점이 돈다. 시점 고정(Ctrl) 중에는 커서를 가두고 늘 돈다
let locked = false, freed = false, drag = null, tc;
const lockCur = () => { const c = $('c'); try { c.requestPointerLock({ unadjustedMovement: true })?.catch?.((e) => { if (e.name === 'NotSupportedError') c.requestPointerLock()?.catch?.(() => {}); }); } catch { /* 가두지 못해도 끌기로 돌릴 수 있다 */ } };
const free = () => { if (document.pointerLockElement) { freed = true; document.exitPointerLock(); } };
const grab = () => { if (isTouch()) fullscreen(); else if (game.sl) lockCur(); };
function start() { audio.init(); audio.setVol(opt.vol); $('title').hidden = true; $('hud').hidden = false; mode = 'play'; game.cam.x = game.p.x; game.cam.z = game.p.z; $('c').focus?.(); }
function pause() { if (mode !== 'play' || game.p.dead) return; mode = 'pause'; $('pause').hidden = false; document.exitPointerLock?.(); game.keys = {}; tc.reset(); }
function resume() { $('pause').hidden = true; mode = 'play'; grab(); }
function hooks() {
  tc = initTouch({ game, playing: () => mode === 'play', sens: () => opt.sens, easy: () => opt.easy, onBag: () => { if (!game.p.dead) ui.openBag(); }, onPause: pause });
  game.persist = persist; game.onBag = (o) => { if (o) { mode = 'bag'; game.keys = {}; tc.reset(); document.exitPointerLock?.(); } else { mode = 'play'; persist(); grab(); } };
  game.onDescend = async () => { if (game.final) return ui.toast('마지막 봉화에 먼저 불을 붙여야 합니다', '#ffb060'); await playScene(isOut(save.floor) ? 'leave' : 'climb'); enter(save.floor + 1); }; game.onBeacon = () => { const d = game.d, go = () => { if (game.d !== d) return; if (mode !== 'play' || game.p.dead) { setTimeout(go, 500); return; } game.final ? ending() : playScene('beacon').then(() => { const n = outNo(save.floor); if (!save.seen?.end && n < LAST) ui.toast(`봉화 ${n} / ${LAST}`, '#ffb060'); }); }; setTimeout(go, 2600); }; game.onKing = (e) => { const s = (save.seen ??= {}); if (s.king) return; s.king = 1; playScene('king').then(() => { ui.boss(e); ui.banner(e.name, e.def.title); }); }; game.onDeath = () => { const l = Math.round(save.gold * 0.1); save.gold -= l; persist(); setTimeout(() => { document.exitPointerLock?.(); $('dead').querySelector('p').textContent = `골드 ${l.toLocaleString()}을 잃었습니다. 장비와 레벨은 그대로 남습니다. 가방에서 장비를 강화하고 다시 도전하세요.`; $('dead').hidden = false; }, 1500); };
  $('b-start').onclick = () => { start(); grab(); arrive(); }; $('b-new').onclick = async () => { save = withKit(fresh()); game.save = save; game.dress(true); mode = 'play'; start(); grab(); await enter(1); }; $('b-res').onclick = resume; const again = async () => { $('dead').hidden = $('pause').hidden = true; mode = 'play'; save.potions = Math.max(3, save.potions); grab(); await enter(save.floor); }; $('b-re').onclick = again; $('b-quit').onclick = again;
  $('o-q').value = opt.q; $('o-v').value = opt.vol; $('o-s').value = opt.sens; $('o-f').checked = opt.fps; const ez = () => { document.body.classList.toggle('easy', opt.easy); $('o-e').value = opt.easy ? 'easy' : 'full'; }; ez(); $('o-e').onchange = (e) => { opt.easy = e.target.value === 'easy'; ez(); tc.reset(); game.lock = null; so(); }; const so = () => store.set(KEY + '-opt', opt); $('o-q').onchange = (e) => { opt.q = e.target.value; opt.lite = false; const need = MOBILE ? opt.q !== 'high' : opt.q === 'low'; if (need !== L) { so(); persist(); location.reload(); return; } res.scale = res.cap = 1; if (L) { applyQ(); frame.once = false; so(); return; } const m = PRE[opt.q][2]; sun.shadow.mapSize.set(m, m); sun.shadow.map?.dispose(); sun.shadow.map = null; applyQ(); frame.once = false; so(); }; $('o-v').oninput = (e) => { opt.vol = +e.target.value; audio.setVol(opt.vol); so(); }; $('o-s').oninput = (e) => { opt.sens = +e.target.value; so(); }; $('o-f').onchange = (e) => { opt.fps = e.target.checked; if (!opt.fps) $('fps').textContent = ''; so(); };
  addEventListener('keydown', (e) => { if (['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(e.code) && mode !== 'pause' && mode !== 'title') e.preventDefault(); if (e.ctrlKey && mode === 'play') e.preventDefault(); if (e.repeat) return; const c = e.code; if (mode === 'cut') { if (c === 'Escape') story.skip(); else if (['Space', 'Enter', 'KeyC'].includes(c)) story.next(); return; } if (c.startsWith('Control')) ctrl = 1e15; if (mode === 'bag') { if (['KeyI', 'Tab', 'Escape'].includes(c)) ui.close(); return; } if (mode === 'pause') { if (c === 'Escape') resume(); return; } if (mode !== 'play') return; if (isTouch() && !Q.has('touch')) setTouch(false); game.keys[c] = true; const m = { Space: 'roll', KeyF: 'q', KeyG: 'r', KeyQ: 'block', KeyE: 'ult', KeyR: 'potion', Digit1: 'potion', KeyC: 'use' }[c]; if (m) game.press[m] = true; if (c.startsWith('Control') && !game.p.dead) { game.shiftLock(); game.sl ? lockCur() : free(); } if (c === 'KeyT') game.lock ? (game.lock = null) : game.findLock(); if ((c === 'KeyI' || c === 'Tab') && !game.p.dead) ui.openBag(); if (c === 'Escape' && !locked) pause(); });
  // Ctrl을 누른 채 W를 누르면 브라우저가 탭을 닫으므로 그때만 한 번 묻는다
  let ctrl = 0; addEventListener('beforeunload', (e) => { if (mode === 'play' && performance.now() < ctrl) { e.preventDefault(); e.returnValue = ''; } });
  addEventListener('keyup', (e) => { if (e.code.startsWith('Control')) ctrl = performance.now() + 600; game.keys[e.code] = false; }); addEventListener('blur', () => { ctrl = Math.min(ctrl, performance.now() + 600); game.keys = {}; tc.reset(); });
  const cv2 = $('c'), endDrag = () => { if (!drag) return; drag = null; cv2.style.cursor = ''; if (!game.sl) free(); };
  cv2.addEventListener('mousedown', (e) => {
    if (mode !== 'play' || isTouch()) return; if (game.sl && !locked) lockCur();
    if (e.button === 0) { game.press.atk = true; game.keys.atkHold = true; }
    if (e.button === 2) { drag = { d: 0, t: performance.now() }; cv2.style.cursor = 'grabbing'; }
    if (e.button === 1) { e.preventDefault(); game.lock ? (game.lock = null) : game.findLock(); }
  });
  // 우클릭을 끌지 않고 짧게 누르면 강공격
  addEventListener('mouseup', (e) => { if (e.button === 0) game.keys.atkHold = false; if (e.button === 2 && drag) { if (mode === 'play' && drag.d < 8 && performance.now() - drag.t < 350) game.press.heavy = true; endDrag(); } });
  addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('blur', () => { endDrag(); game.keys = {}; });
  addEventListener('mousemove', (e) => {
    if (drag && !(e.buttons & 2)) endDrag(); if (drag) drag.d += Math.abs(e.movementX) + Math.abs(e.movementY);
    if (mode !== 'play' || isTouch() || (!drag && !game.sl) || game.lock) return;
    // 끌다가 모니터 끝에 닿으면 커서를 가둬 계속 돌 수 있게 한다
    if (drag && !locked && drag.d > 8 && (e.screenX <= 2 || e.screenY <= 2 || e.screenX >= screen.width - 3 || e.screenY >= screen.height - 3)) lockCur();
    const s = 0.0023 * opt.sens * (drag && !locked ? 1.5 : 1); game.cam.yaw -= clamp(e.movementX, -220, 220) * s; game.cam.pitch += clamp(e.movementY, -160, 160) * s * 0.85;
  });
  document.addEventListener('pointerlockchange', () => { const was = locked; locked = !!document.pointerLockElement; if (locked && !drag && !game.sl) { free(); return; } if (was && !locked && !freed && mode === 'play') pause(); if (!locked) freed = false; }); document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); if (mode !== 'load') persist(); } }); addEventListener('pagehide', persist); let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { applyQ(); frame.once = false; }, 120); });
  $('c').addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (!sessionStorage.getItem('ed-lost')) { sessionStorage.setItem('ed-lost', '1'); opt.lite = true; if (MOBILE) opt.q = 'auto'; store.set(KEY + '-opt', opt); if (mode !== 'load') persist(); location.reload(); return; } $('fade').textContent = '그래픽 장치가 초기화되었습니다. 다른 탭을 닫고 새로고침해 주세요.'; $('fade').style.opacity = 1; mode = 'load'; });
}
boot().catch((e) => { console.error(e); $('fade').style.opacity = 1; $('fade').textContent = MOBILE ? '이 화면에서는 3D 게임을 열 수 없습니다. 크롬이나 사파리에서 주소를 다시 열어 주세요.' : 'WebGL2를 사용할 수 없습니다. 브라우저의 하드웨어 가속을 켜고 다시 열어 주세요.'; });
