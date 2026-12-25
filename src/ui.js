import * as THREE from 'three';
import { RARITY, SLOTS, AFFIX, MAX_PLUS, baseStats, power, enhanceInfo, enhance, salvage } from './items.js';
import { xpNeed } from './game.js';
import { wdef } from './weapons.js';
import { N, TILE } from './dungeon.js';
import { audio } from './audio.js';
import { damp } from './util.js';

const $ = (i) => document.getElementById(i), V = new THREE.Vector3();
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const icon = (it) => `<svg><use href="#i-${it.slot === 'weapon' ? it.kind : it.slot}"/></svg>`;
export class UI {
  constructor() {
    this.hurt = 0; this.heal = 0; this.sel = null; const L = $('fxl');
    this.dn = Array.from({ length: 28 }, () => { const e = document.createElement('div'); L.append(e); return { e, t: 9, x: 0, y: 0, z: 0, dx: 0 }; }); this.di = 0;
    this.eb = Array.from({ length: 14 }, () => { const e = document.createElement('div'); e.className = 'eb'; e.innerHTML = '<i></i>'; L.append(e); return { e, i: e.firstChild }; });
    this.f = { hp: document.querySelector('.hp .fill'), lag: document.querySelector('.hp .lag'), ht: document.querySelector('.hp em'), st: document.querySelector('.st .fill'), xp: document.querySelector('.xp .fill'), lv: document.querySelector('#lv b') }; this.lag = 1; this.blag = 1; this.txt = {}; this.mt = 0;
    $('bag').addEventListener('click', (e) => this.bagClick(e)); $('bag').addEventListener('dblclick', (e) => { const b = e.target.closest('[data-i]'); if (b) { this.sel = +b.dataset.i; this.equip(); } });
  }
  set(el, id, v) { if (this.txt[id] !== v) { this.txt[id] = v; el.textContent = v; } }
  dmg(x, y, z, v, cls = '') { const d = this.dn[this.di++ % this.dn.length]; d.t = 0; d.x = x + (Math.random() - 0.5) * 0.5; d.y = y; d.z = z + (Math.random() - 0.5) * 0.5; d.dx = (Math.random() - 0.5) * 50; d.e.className = 'dn ' + cls; d.e.textContent = v; d.e.style.display = 'block'; }
  anim(el) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
  toast(t, c = '#ffe2b8') { const e = $('toast'); e.textContent = t; e.style.color = c; this.anim(e); }
  cut(t, c) { const e = $('cut'); e.style.setProperty('--w', c); e.firstElementChild.textContent = t; this.anim(e); }
  banner(a, b) { const e = $('ban'); e.children[0].textContent = a; e.children[1].textContent = b; this.anim(e); }
  floor(n, name) { this.banner(name, `지하 ${n}층`); }
  log(html) { const p = document.createElement('p'); p.innerHTML = html; $('log').append(p); setTimeout(() => p.remove(), 3800); while ($('log').children.length > 7) $('log').firstChild.remove(); }
  gain(k, v) { const n = performance.now(), nm = { gold: '골드', stone: '강화석', potion: '물약' }[k]; if (this.lastG?.k === k && n - this.lastG.t < 1200 && this.lastG.p.isConnected) { this.lastG.v += v; this.lastG.t = n; this.lastG.p.textContent = `${nm} +${this.lastG.v}`; return; } this.log(`${nm} +${v}`); this.lastG = { k, v, t: n, p: $('log').lastChild }; }
  got(it) { this.log(`<span style="color:${RARITY[it.rarity].color}">${esc(it.name)}</span> 획득`); if (it.rarity >= 3) this.toast(`${RARITY[it.rarity].name} 장비 획득: ${it.name}`, RARITY[it.rarity].color); if (!this.tip) { this.tip = true; setTimeout(() => this.toast('I 키를 눌러 장비를 착용하고 강화하세요'), 1600); } }
  boss(e) { this.bossE = e; $('bossb').hidden = !e; if (e) { $('bossb').firstElementChild.textContent = e.name; this.blag = 1; } }
  proj(cam, x, y, z) { V.set(x, y, z).project(cam); return V.z < 1 && V.z > -1 ? [(V.x * 0.5 + 0.5) * innerWidth, (-V.y * 0.5 + 0.5) * innerHeight] : null; }
  update(g, dt) {
    const p = g.p, s = g.save, f = this.f, cam = g.camera; const h = Math.max(0, p.hp / p.s.hp); this.lag = h > this.lag ? h : damp(this.lag, h, 4, dt);
    f.hp.style.transform = `scaleX(${h.toFixed(4)})`; f.lag.style.transform = `scaleX(${this.lag.toFixed(4)})`; f.st.style.transform = `scaleX(${(Math.max(0, p.st) / 100).toFixed(3)})`; f.xp.style.transform = `scaleX(${(s.xp / xpNeed(s.lvl)).toFixed(3)})`; this.set(f.ht, 'hp', `${Math.ceil(p.hp)} / ${p.s.hp}`); this.set(f.lv, 'lv', s.lvl); this.set($('gold'), 'g', s.gold.toLocaleString()); this.set($('stone'), 's', s.stones);
    if (this.kind !== p.wd) { this.kind = p.wd; for (const k of ['q', 'r', 'c']) { const e = $('sk-' + k), S = k === 'c' ? p.wd.ult : p.wd[k]; e.querySelector('use').setAttribute('href', '#i-' + S.id); e.querySelector('span').textContent = S.name; } }
    const cd = (id, v, m) => { $(id).children[1].style.transform = `scaleY(${Math.max(0, Math.min(1, v / m)).toFixed(3)})`; }; cd('sk-q', p.cdQ, p.wd.q.cd * (1 - p.s.cdr / 100)); cd('sk-r', p.cdR, p.wd.r.cd * (1 - p.s.cdr / 100)); cd('sk-c', 100 - p.ult, 100); $('sk-c').classList.toggle('on', p.ult >= 100); $('sk-c').style.setProperty('--w', p.wd.css); this.set($('sk-c').lastElementChild, 'ul', p.ult >= 100 ? '' : Math.floor(p.ult) + '%'); cd('sk-f', s.potions ? p.drinkT : 1, 1); this.set($('sk-f').lastElementChild, 'po', s.potions);
    if (this.bossE) { const b = this.bossE, k = Math.max(0, b.hp / b.max); this.blag = damp(this.blag, k, 3, dt); const q = $('bossb').lastElementChild.children; q[0].style.transform = `scaleX(${this.blag})`; q[1].style.transform = `scaleX(${k})`; }
    const n = g.near; $('use').classList.toggle('on', !!n && !p.dead); if (n) this.set($('use').lastElementChild, 'use', n.label);
    for (const d of this.dn) { if (d.t > 0.9) { if (d.e.style.display !== 'none') d.e.style.display = 'none'; continue; } d.t += dt; const q = this.proj(cam, d.x, d.y, d.z); if (!q) { d.e.style.opacity = 0; continue; } const t = d.t / 0.9, sc = t < 0.12 ? 0.6 + t * 6 : 1.32 - Math.min(0.32, (t - 0.12) * 1.6); d.e.style.opacity = t > 0.6 ? (1 - t) / 0.4 : 1; d.e.style.transform = `translate(${q[0] + d.dx * t}px,${q[1] - 70 * t}px) translate(-50%,-50%) scale(${sc})`; }
    let k = 0; for (const e of g.enemies) { if (k >= this.eb.length) break; if (e.hp <= 0 || e.def.boss || (e.showT <= 0 && g.lock !== e)) continue; const q = this.proj(cam, e.x, e.def.bar ?? (e.kind === 'knight' ? 2.75 : 2.2), e.z); if (!q) continue; const b = this.eb[k++]; b.e.style.display = 'block'; b.e.classList.toggle('el', !!e.def.elite); b.e.style.transform = `translate(${q[0]}px,${q[1]}px) translate(-50%,0)`; b.i.style.transform = `scaleX(${e.hp / e.max})`; } for (; k < this.eb.length; k++) if (this.eb[k].e.style.display !== 'none') this.eb[k].e.style.display = 'none';
    const lm = $('lockm'), l = g.lock && this.proj(cam, g.lock.x, g.lock.def.h ?? (g.lock.def.boss ? 2.4 : 1.25), g.lock.z); lm.style.display = l ? 'block' : 'none'; if (l) lm.style.transform = `translate(${l[0]}px,${l[1]}px)`;
    this.hurt = damp(this.hurt, 0, 3.5, dt); this.heal = damp(this.heal, 0, 2, dt); if ((this.mt -= dt) < 0) { this.mt = 0.1; this.map(g); }
  }
  map(g) {
    const c = $('map').getContext('2d'), d = g.d, p = g.p, S = 95, z = 7.2; c.clearRect(0, 0, 190, 190); c.save(); c.translate(S, S); c.rotate(g.cam.yaw + Math.PI); c.translate(-p.x / TILE * z, -p.z / TILE * z);
    const px = Math.floor(p.x / TILE), pz = Math.floor(p.z / TILE); for (let y = Math.max(0, pz - 19); y < Math.min(N, pz + 20); y++) for (let x = Math.max(0, px - 19); x < Math.min(N, px + 20); x++) if (g.seen[y * N + x]) { const r = d.rid[y * N + x], t = r >= 0 ? d.rooms[r].type : ''; c.fillStyle = t === 'boss' ? '#7a2a20' : t === 'treasure' ? '#80642c' : t === 'shrine' ? '#2b6a5b' : r >= 0 ? '#6d5a47' : '#4e4136'; c.fillRect(x * z, y * z, z + 0.4, z + 0.4); }
    const dot = (x, y, col, r) => { c.fillStyle = col; c.beginPath(); c.arc(x / TILE * z, y / TILE * z, r, 0, 7); c.fill(); }; const vis = (o) => g.seen[Math.floor(o.z / TILE) * N + Math.floor(o.x / TILE)]; for (const o of d.interact) if (!o.used && vis(o)) dot(o.x, o.z, { chest: '#ffc94d', fountain: '#4de0b8', anvil: '#c9d2dc', portal: '#8fb8ff' }[o.type], 3.6); for (const e of g.enemies) if (e.hp > 0 && vis(e)) dot(e.x, e.z, '#ff4a35', e.def.boss ? 6 : e.def.elite ? 4.4 : 3); c.restore();
    if (!g.bossDead) { const a = Math.atan2(d.boss.wx - p.x, d.boss.wz - p.z) - g.cam.yaw; c.save(); c.translate(S, S); c.rotate(-a); c.fillStyle = '#ff7a45'; c.beginPath(); c.moveTo(0, -91); c.lineTo(-7, -78); c.lineTo(7, -78); c.fill(); c.restore(); } c.fillStyle = '#fff3de'; c.save(); c.translate(S, S); c.rotate(-(p.yaw - g.cam.yaw)); c.beginPath(); c.moveTo(0, -8); c.lineTo(-5, 6); c.lineTo(0, 3); c.lineTo(5, 6); c.fill(); c.restore();
    this.set($('obj'), 'obj', g.bossDead ? '포탈로 다음 층에 내려가세요' : g.barrier ? '군주를 쓰러뜨리세요' : '화살표를 따라 군주의 방을 찾으세요');
  }
  // ── 가방 / 강화 ────────────────────────────
  openBag(fromAnvil) { this.g.onBag?.(true); $('bag').hidden = false; if (fromAnvil || this.sel == null) this.sel = 'weapon'; this.draw(); audio.play('ui'); }
  item() { const s = this.g.save; return typeof this.sel === 'number' ? s.inv[this.sel] : s.eq[this.sel]; }
  draw(cls = '') {
    const g = this.g, s = g.save, it = this.item(), st = g.stats(); const cell = (i) => `<div class="ic" style="--q:${RARITY[i.rarity].color}">${icon(i)}${i.plus ? `<u>+${i.plus}</u>` : ''}${s.eq[i.slot]?.id !== i.id && power(i) > power(s.eq[i.slot]) ? '<s>▲</s>' : ''}</div>`;
    let det = '<p>장비를 선택하면 능력치와 강화 정보가 표시됩니다.</p>'; if (it) {
      const b = baseStats(it), eq = typeof this.sel !== 'number', cur = s.eq[it.slot], cb = !eq && cur ? baseStats(cur) : null, nx = it.plus < MAX_PLUS ? baseStats({ ...it, plus: it.plus + 1 }) : null, nm = { atk: '공격력', def: '방어력', hp: '최대 체력' }; const rows = Object.keys(nm).filter((k) => b[k] || cb?.[k]).map((k) => { const df = cb ? b[k] - cb[k] : 0; return `<li><span>${nm[k]}</span><b>${b[k]}${df ? ` <span class="${df > 0 ? 'up' : 'dw'}">${df > 0 ? '+' : ''}${df}</span>` : ''}</b></li>`; }).join(''); const W = it.slot === 'weapon' ? wdef(it) : null, info = W ? `<dl class="wi" style="--w:${W.css}"><p>${W.name}: ${W.style}</p><div><dt>고유 능력, ${W.passive[0]}</dt><dd>${W.passive[1]}</dd></div>${['q', 'r'].map((k) => `<div><dt><svg><use href="#i-${W[k].id}"/></svg>${k.toUpperCase()} ${W[k].name}</dt><dd>${W[k].desc} (${W[k].cd}초)</dd></div>`).join('')}<div><dt><svg><use href="#i-${W.ult.id}"/></svg>C 필살기, ${W.ult.name}</dt><dd>${W.ult.desc}</dd></div></dl>` : ''; const c = enhanceInfo(it), v = salvage(it), can = s.gold >= c.gold && s.stones >= c.stone;
      det = `<h3>${esc(it.name)}${it.plus ? ` +${it.plus}` : ''}</h3><span>${RARITY[it.rarity].name} ${SLOTS[it.slot]}, ${it.lv}층</span><ul>${rows}${it.af.map(([k, x]) => `<li class="af"><span>${AFFIX[k][0]}</span><b>+${x}${AFFIX[k][1]}</b></li>`).join('')}</ul>${info}${eq ? '' : `<nav><button data-a="eq">장착</button><button data-a="sal">분해 (강화석 ${v.stones})</button></nav>`}
      <div class="en ${cls}">${nx ? `<div class="rt">${c.rate}%</div><b>+${it.plus} → +${it.plus + 1}</b><p>${Object.keys(nm).filter((k) => b[k]).map((k) => `${nm[k]} ${b[k]} → ${nx[k]}`).join('<br>')}<br>골드 ${c.gold.toLocaleString()}, 강화석 ${c.stone}개${c.drop ? '<br>실패하면 1단계 하락합니다.' : ''}${it.pity ? `<br>실패 보정 +${it.pity * 5}%` : ''}</p><button data-a="en" ${can ? '' : 'disabled'}>${can ? '강화하기' : '재료가 부족합니다'}</button>` : '<div class="rt">최대 강화</div>'}</div>`; }
    $('bag').innerHTML = `<div class="inv"><div class="hd"><h2>가방과 강화</h2><div><span><svg><use href="#i-gold"/></svg>${s.gold.toLocaleString()}</span><span><svg><use href="#i-stone"/></svg>${s.stones}</span><button data-a="junk">일반 장비 모두 분해</button><button data-a="x">닫기</button></div></div>
    <section><h3>착용 중</h3>${Object.keys(SLOTS).map((k) => { const i = s.eq[k]; return `<button class="sl ${this.sel === k ? 'sel' : ''}" data-s="${k}">${i ? cell(i) : '<div class="ic" style="--q:#4a3a2c"></div>'}<span>${i ? esc(i.name) : `${SLOTS[k]} 없음`}</span></button>`; }).join('')}
    <dl class="sts">${[['공격력', st.atk], ['방어력', Math.round(st.def)], ['최대 체력', st.hp], ['치명타', `${st.crit}%`], ['치명타 피해', `+${st.cdmg}%`], ['공격 속도', `+${st.aspd}%`]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></section>
    <section><h3>가방 ${s.inv.length}/30</h3><div class="gr">${Array.from({ length: Math.max(30, s.inv.length) }, (_, i) => (s.inv[i] ? `<button data-i="${i}" class="${this.sel === i ? 'sel' : ''}" title="${esc(s.inv[i].name)}">${cell(s.inv[i])}</button>` : '<div class="no"></div>')).join('')}</div></section>
    <section class="dt" style="--q:${it ? RARITY[it.rarity].color : '#fff'}">${det}</section></div>`;
  }
  equip() { const s = this.g.save, it = s.inv[this.sel]; if (!it) return; const o = s.eq[it.slot]; s.eq[it.slot] = it; if (o) s.inv[this.sel] = o; else s.inv.splice(this.sel, 1); this.sel = it.slot; this.g.dress(); audio.play('loot'); this.draw(); }
  bagClick(e) {
    const b = e.target.closest('button'); if (!b) { if (e.target === $('bag')) this.close(); return; } const s = this.g.save, D = b.dataset; if (D.i != null) { this.sel = +D.i; audio.play('ui'); this.draw(); } else if (D.s) { this.sel = D.s; audio.play('ui'); this.draw(); }
    else if (D.a === 'x') this.close(); else if (D.a === 'eq') this.equip(); else if (D.a === 'sal') { const v = salvage(s.inv[this.sel]); s.stones += v.stones; s.gold += v.gold; s.inv.splice(this.sel, 1); this.sel = s.inv.length ? Math.min(this.sel, s.inv.length - 1) : 'weapon'; audio.play('gold'); this.draw(); }
    else if (D.a === 'junk') { s.inv = s.inv.filter((i) => { if (i.rarity || i.plus || i.keep) return true; const v = salvage(i); s.stones += v.stones; s.gold += v.gold; return false; }); this.sel = 'weapon'; audio.play('gold'); this.draw(); }
    else if (D.a === 'en') { const it = this.item(), r = enhance(it, s); audio.play(r === 'ok' ? 'ok' : 'fail'); this.g.dress(); this.draw(r === 'ok' ? 'ok' : 'bad'); this.g.persist?.(); }
  }
  close() { $('bag').hidden = true; this.g.onBag?.(false); }
}
