// 휴대폰·태블릿 조작: 왼쪽은 이동 스틱, 오른쪽은 시점, 버튼은 [data-t]
import { clamp, wrap } from './util.js';

const dirX = Math.sin, dirZ = Math.cos;

const $ = (i) => document.getElementById(i), HOLD = { atk: 'atkHold', block: 'block' };
export const isTouch = () => document.body.classList.contains('touch');
export const setTouch = (on) => document.body.classList.toggle('touch', on);
// ctx: { game, playing(), sens(), easy(), onBag(), onPause() }
export function initTouch(ctx) {
  const P = new Map(), st = $('stick'), nub = st.firstElementChild, R = 52, S = { x: 0, y: 0, run: false }, E = { hold: false, tap: 0, idle: 9, mine: false, away: 0, sk: 0 }; const g = ctx.game;
  const nubTo = (x, y) => { nub.style.transform = `translate(${x}px,${y}px)`; };
  const free = () => { S.x = S.y = 0; S.run = false; g.keys.mx = g.keys.my = 0; g.keys.run = false; st.classList.remove('on', 'run'); st.style.left = st.style.top = ''; nubTo(0, 0); };
  const up = (e) => { const q = P.get(e.pointerId); if (!q) return; P.delete(e.pointerId); if (q.k === 'stick') free(); if (q.b) { q.b.classList.remove('dn2'); const h = HOLD[q.b.dataset.t]; if (h) g.keys[h] = false; if (q.b.dataset.t === 'atk') E.hold = false; } };
  addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return; if (!isTouch()) setTouch(true); if (!ctx.playing()) return;
    const b = e.target.closest?.('[data-t]'); e.preventDefault(); if (e.target.hasPointerCapture?.(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
    if (b) {
      const t = b.dataset.t; if (t === 'bag') return ctx.onBag(); if (t === 'pause') return ctx.onPause(); if (t === 'lock') { g.lock ? (g.lock = null) : g.findLock(); return; }
      if (ctx.easy() && t === 'atk') { E.hold = true; E.tap = 0.5; } else { if (ctx.easy()) { if (t === 'roll') E.away = 0.3; else if (t === 'ult' && !g.lock) seek(); } g.press[t] = true; } if (HOLD[t] && !(ctx.easy() && t === 'atk')) g.keys[HOLD[t]] = true; b.classList.add('dn2'); P.set(e.pointerId, { k: 'look', b, x: e.clientX, y: e.clientY }); return;
    }
    if (e.clientX < innerWidth * 0.42 && ![...P.values()].some((q) => q.k === 'stick')) { P.set(e.pointerId, { k: 'stick', x: e.clientX, y: e.clientY }); st.style.left = e.clientX + 'px'; st.style.top = e.clientY + 'px'; st.classList.add('on'); } else P.set(e.pointerId, { k: 'look', x: e.clientX, y: e.clientY });
  }, { passive: false });
  addEventListener('pointermove', (e) => {
    const q = P.get(e.pointerId); if (!q || !ctx.playing()) return; const dx = e.clientX - q.x, dy = e.clientY - q.y;
    if (q.k === 'stick') { const d = Math.hypot(dx, dy), k = Math.min(1, R / (d || 1)); nubTo(dx * k, dy * k); const on = d > 9; S.x = on ? dx / d : 0; S.y = on ? dy / d : 0; S.run = d > R * (ctx.easy() ? 0.85 : 1.35); st.classList.toggle('run', S.run); return; }
    q.x = e.clientX; q.y = e.clientY; if (g.lock) return; const s = 0.0062 * ctx.sens(); g.cam.yaw -= clamp(dx, -90, 90) * s; g.cam.pitch += clamp(dy, -90, 90) * s * 0.75; q.used = true;
  });
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  // 확대·스크롤 제스처와 가상 마우스 이벤트를 막는다
  addEventListener('touchstart', (e) => { if (ctx.playing() && e.cancelable) e.preventDefault(); }, { passive: false }); addEventListener('touchmove', (e) => { if (ctx.playing() && e.cancelable) e.preventDefault(); }, { passive: false }); addEventListener('gesturestart', (e) => e.preventDefault());
  // ── 쉬운 조작: 공격을 누르고 있으면 가까운 적에게 다가가 베고 기술까지 쓴다 ──
  const gap = (e) => Math.hypot(e.x - g.p.x, e.z - g.p.z) - e.r;
  const seek = () => { const p = g.p; let b = null, bs = 1e9; for (const e of g.enemies) { if (e.hp <= 0 || e.invul) continue; const d = gap(e); if (d > 13 || !g.los(p.x, p.z, e.x, e.z)) continue; const s = d + Math.abs(wrap(Math.atan2(e.x - p.x, e.z - p.z) - g.cam.yaw)) * 1.2; if (s < bs) { bs = s; b = e; } } g.lock = b; E.mine = !!b; E.idle = 0; return b; };
  const go = (a, run) => { const o = a - g.cam.yaw; g.keys.mx = -dirX(o); g.keys.my = -dirZ(o); g.keys.run = run; };
  const easy = (dt) => {
    const p = g.p, k = g.keys, pr = g.press; E.tap -= dt; E.away -= dt; E.sk -= dt; k.atkHold = false; if (p.dead) return;
    // 물약, 상자, 샘은 알아서 쓴다
    if (p.hp < p.s.hp * 0.4 && g.save.potions > 0 && p.drinkT <= 0 && !(p.healLeft > 0) && (p.state === 'free' || p.state === 'attack')) pr.potion = true;
    const n = g.near; if (n && !n.used && (n.type === 'chest' || (n.type === 'fountain' && p.hp < p.s.hp * 0.6))) pr.use = true;
    if (S.run && g.enemies.some((e) => e.hp > 0 && gap(e) < 7)) k.run = false; // 싸울 때는 구를 기력을 남긴다
    if (E.away > 0 && g.lock && !S.x && !S.y && p.state !== 'roll') go(Math.atan2(p.x - g.lock.x, p.z - g.lock.z), false);
    if (!E.hold && E.tap <= 0) { E.idle += dt; if (E.mine && E.idle > (S.x || S.y ? 0.7 : 1.6)) { g.lock = null; E.mine = false; } return; }
    E.idle = 0; let t = g.lock; if (!t || t.hp <= 0 || t.invul || gap(t) > 14) t = seek(); if (!t) { k.atkHold = p.st > 30; return; }
    const d = gap(t), far = p.wd.range ? p.wd.range * 0.8 : 1.5, see = g.los(p.x, p.z, t.x, t.z);
    if ((d > far || !see) && !S.x && !S.y && E.away <= 0) { if (!see) { seek(); } go(Math.atan2(t.x - p.x, t.z - p.z), d > 5 && p.st > 40); if (d > far + 0.8) return; }
    if (p.st < 26) E.rest = true; else if (p.st > 44) E.rest = false; if (E.rest) return; // 언제든 한 번은 구를 수 있게 기력을 남긴다
    if (E.sk <= 0 && d < Math.max(far, 3)) { const q = p.cdQ <= 0 ? 'q' : p.cdR <= 0 ? 'r' : ''; if (q) { pr[q] = true; if (p.state === 'free') E.sk = 1.4; return; } }
    if (d < far + 2.2) k.atkHold = true;
  };
  return { reset() { P.clear(); E.hold = false; E.tap = 0; free(); document.querySelectorAll('.dn2').forEach((b) => b.classList.remove('dn2')); },
    // 시점을 만지지 않을 때는 이동 방향으로 카메라가 천천히 따라간다
    tick(dt) { if (!isTouch()) return; g.keys.mx = S.x; g.keys.my = S.y; g.keys.run = S.run; if ((g.ez = ctx.easy())) easy(dt); if (g.lock || !g.keys.mx || [...P.values()].some((q) => q.k === 'look' && !q.b)) return; g.cam.yaw -= g.keys.mx * dt * (g.keys.my > 0.5 ? 0.35 : 1.15); } };
}
export const fullscreen = () => { if (!isTouch() || document.fullscreenElement) return; try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.then(() => screen.orientation?.lock?.('landscape')?.catch(() => {})).catch(() => {}); } catch { /* 지원하지 않는 기기 */ } };
