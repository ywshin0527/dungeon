// 휴대폰·태블릿 조작: 왼쪽은 이동 스틱, 오른쪽은 시점, 버튼은 [data-t]
import { clamp } from './util.js';

const $ = (i) => document.getElementById(i), HOLD = { atk: 'atkHold', block: 'block' };
export const isTouch = () => document.body.classList.contains('touch');
export const setTouch = (on) => document.body.classList.toggle('touch', on);
// ctx: { game, playing(), sens(), onBag(), onPause() }
export function initTouch(ctx) {
  const P = new Map(), st = $('stick'), nub = st.firstElementChild, R = 52; const g = ctx.game;
  const nubTo = (x, y) => { nub.style.transform = `translate(${x}px,${y}px)`; };
  const free = () => { g.keys.mx = g.keys.my = 0; g.keys.run = false; st.classList.remove('on', 'run'); st.style.left = st.style.top = ''; nubTo(0, 0); };
  const up = (e) => { const q = P.get(e.pointerId); if (!q) return; P.delete(e.pointerId); if (q.k === 'stick') free(); if (q.b) { q.b.classList.remove('dn2'); const h = HOLD[q.b.dataset.t]; if (h) g.keys[h] = false; } };
  addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return; if (!isTouch()) setTouch(true); if (!ctx.playing()) return;
    const b = e.target.closest?.('[data-t]'); e.preventDefault(); if (e.target.hasPointerCapture?.(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
    if (b) {
      const t = b.dataset.t; if (t === 'bag') return ctx.onBag(); if (t === 'pause') return ctx.onPause(); if (t === 'lock') { g.lock ? (g.lock = null) : g.findLock(); return; }
      g.press[t] = true; if (HOLD[t]) g.keys[HOLD[t]] = true; b.classList.add('dn2'); P.set(e.pointerId, { k: 'look', b, x: e.clientX, y: e.clientY }); return;
    }
    if (e.clientX < innerWidth * 0.42 && ![...P.values()].some((q) => q.k === 'stick')) { P.set(e.pointerId, { k: 'stick', x: e.clientX, y: e.clientY }); st.style.left = e.clientX + 'px'; st.style.top = e.clientY + 'px'; st.classList.add('on'); } else P.set(e.pointerId, { k: 'look', x: e.clientX, y: e.clientY });
  }, { passive: false });
  addEventListener('pointermove', (e) => {
    const q = P.get(e.pointerId); if (!q || !ctx.playing()) return; const dx = e.clientX - q.x, dy = e.clientY - q.y;
    if (q.k === 'stick') { const d = Math.hypot(dx, dy), k = Math.min(1, R / (d || 1)); nubTo(dx * k, dy * k); const on = d > 9; g.keys.mx = on ? dx / d : 0; g.keys.my = on ? dy / d : 0; g.keys.run = d > R * 1.35; st.classList.toggle('run', g.keys.run); return; }
    q.x = e.clientX; q.y = e.clientY; if (g.lock) return; const s = 0.0062 * ctx.sens(); g.cam.yaw -= clamp(dx, -90, 90) * s; g.cam.pitch += clamp(dy, -90, 90) * s * 0.75; q.used = true;
  });
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  // 확대·스크롤 제스처와 가상 마우스 이벤트를 막는다
  addEventListener('touchstart', (e) => { if (ctx.playing() && e.cancelable) e.preventDefault(); }, { passive: false }); addEventListener('touchmove', (e) => { if (ctx.playing() && e.cancelable) e.preventDefault(); }, { passive: false }); addEventListener('gesturestart', (e) => e.preventDefault());
  return { reset() { P.clear(); free(); document.querySelectorAll('.dn2').forEach((b) => b.classList.remove('dn2')); },
    // 시점을 만지지 않을 때는 이동 방향으로 카메라가 천천히 따라간다
    tick(dt) { if (g.lock || !g.keys.mx || [...P.values()].some((q) => q.k === 'look' && !q.b)) return; g.cam.yaw -= g.keys.mx * dt * (g.keys.my > 0.5 ? 0.35 : 1.15); } };
}
export const fullscreen = () => { if (!isTouch() || document.fullscreenElement) return; try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.then(() => screen.orientation?.lock?.('landscape')?.catch(() => {})).catch(() => {}); } catch { /* 지원하지 않는 기기 */ } };
