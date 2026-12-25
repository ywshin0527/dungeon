// 등급별 능력: 같은 무기라도 등급이 다르면 기술 두 개, 필살기, 등급 특성이 모두 달라진다
//  일반은 그 무기의 기본 기술, 고급부터는 같은 계열에서 서로 다른 조합을 받는다
const FAMILY = [
  ['sword', 'falchion', 'scimitar', 'sabre', 'gladius', 'khopesh', 'machete', 'jian', 'cutlass', 'estoc', 'rapier', 'katana', 'shield'],
  ['great', 'flamberge', 'odachi', 'claymore', 'executioner', 'saw', 'greataxe', 'maul', 'anchor', 'axe', 'scythe'],
  ['dual', 'dagger', 'claws', 'tonfa', 'katar', 'sai', 'sickles', 'fans', 'nunchaku', 'hatchets', 'fist'],
  ['hammer', 'flail', 'club', 'pick', 'bell', 'mace', 'whip'],
  ['spear', 'trident', 'lance', 'naginata', 'guandao', 'glaive', 'bo', 'doubleblade', 'harpoon', 'halberd'],
  ['bow', 'longbow', 'shuriken', 'javelin', 'pistol', 'musket', 'cannon', 'boomerang', 'kunai', 'crossbow', 'chakram'],
  ['staff', 'wand', 'orb', 'harp', 'lantern', 'cards', 'tome'],
];
const near = (g, e, R) => g.enemies.filter((o) => o !== e && o.hp > 0 && Math.hypot(o.x - e.x, o.z - e.z) < R + o.r && g.los(e.x, e.z, o.x, o.z));
const every = (p, k, n) => (p[k] = (p[k] ?? 0) + 1) % n === 0, still = (p) => Math.hypot(p.vx, p.vz) < 0.8;
const slow = (e, t) => { e.chillT = Math.max(e.chillT ?? 0, t); };
const TRAITS = {
  1: [
    ['예리함', '치명타 확률이 8% 늘어납니다.', { crit: () => 8 }],
    ['선제공격', '체력이 가득한 적에게 피해가 40% 늘어납니다.', { m: (g, p, e) => (e.hp >= e.max ? 1.4 : 1) }],
    ['추격', '이동하면서 맞히면 피해가 12% 늘어납니다.', { m: (g, p) => (still(p) ? 1 : 1.12) }],
    ['견고', '받는 피해가 10% 줄어듭니다.', { hurt: 0.9 }],
    ['활력', '적을 처치하면 체력을 3% 회복합니다.', { kill: (g, p) => { p.hp = Math.min(p.s.hp, p.hp + p.s.hp * 0.03); } }],
    ['재물운', '적을 처치하면 골드를 더 얻습니다.', { kill: (g, p, e) => g.drop('gold', e.x, e.z, Math.ceil(4 * 1.28 ** (g.floor - 1))) }],
  ],
  2: [
    ['빙결의 손길', '맞은 적이 1.5초 동안 느려집니다.', { hit: (g, p, e) => slow(e, 1.5) }],
    ['파열', '여섯 번째로 맞힐 때마다 작은 폭발이 일어납니다.', { hit: (g, p, e) => { if (every(p, 'gA', 6)) { g.blast(e.x, e.z, 2.2, p.wd.color, 18); for (const q of [e, ...near(g, e, 2)]) g.raw(q, Math.round(p.s.atk * 0.7)); } } }],
    ['거인 사냥', '정예와 군주에게 주는 피해가 18% 늘어납니다.', { m: (g, p, e) => (e.def.elite || e.def.boss ? 1.18 : 1) }],
    ['전투의 리듬', '맞힐 때마다 기술 대기 시간이 0.12초 줄어듭니다.', { hit: (g, p) => { p.cdQ = Math.max(0, p.cdQ - 0.12); p.cdR = Math.max(0, p.cdR - 0.12); } }],
    ['배수진', '체력이 절반 아래면 피해가 25% 늘어납니다.', { m: (g, p) => (p.hp < p.s.hp * 0.5 ? 1.25 : 1) }],
    ['반격 태세', '방어에 성공한 뒤 3초 동안 피해가 30% 늘어납니다.', { m: (g, p) => (g.time - (p.blockAt ?? -9) < 3 ? 1.3 : 1) }],
  ],
  3: [
    ['흡혈귀', '준 피해의 2.5%만큼 체력을 회복합니다.', { hit: (g, p, e, o, v) => { p.hp = Math.min(p.s.hp, p.hp + v * 0.025); } }],
    ['연쇄 번개', '다섯 번째로 맞힐 때마다 주위 적 셋에게 번개가 튑니다.', { hit: (g, p, e) => { if (every(p, 'gB', 5)) near(g, e, 6).slice(0, 3).forEach((q) => { g.fx.bolt(e.x, 1.2, e.z, q.x, 1.1, q.z, p.wd.color, 0.14); g.raw(q, Math.round(p.s.atk * 0.8)); }); } }],
    ['영웅의 기백', '필살기 게이지가 50% 빨리 찹니다.', { ult: 1.5 }],
    ['메아리', '맞힐 때 15% 확률로 피해의 60%가 한 번 더 들어갑니다.', { hit: (g, p, e, o, v) => { if (Math.random() < 0.15) g.raw(e, Math.max(1, Math.round(v * 0.6))); } }],
    ['불굴', '받는 피해가 18% 줄고 공격 중 밀려나지 않습니다.', { hurt: 0.82, steady: true }],
    ['사냥 본능', '치명타 확률 +10%, 치명타 피해 +25%.', { crit: () => 10, cd: 0.25 }],
  ],
  4: [
    ['전설: 별의 낙인', '여덟 번째로 맞힐 때마다 하늘에서 별이 떨어집니다.', { hit: (g, p, e) => { if (every(p, 'gC', 8)) { g.fx.bolt(e.x, 6.3, e.z, e.x, 0.1, e.z, p.wd.color, 0.5); g.blast(e.x, e.z, 3.2, p.wd.color, 40); for (const q of [e, ...near(g, e, 3)]) g.raw(q, Math.round(p.s.atk * 1.8)); } } }],
    ['전설: 불사', '쓰러질 피해를 받으면 체력 40%로 버팁니다. (60초마다)', { undying: 60 }],
    ['전설: 시간 왜곡', '기술 대기 시간이 40% 빨리 줄어듭니다.', { cdr: 0.4 }],
    ['전설: 쌍둥이 그림자', '기술을 쓰면 0.35초 뒤 그림자 폭발이 뒤따릅니다.', { cast: (g, p) => g.hazards.push({ t: 0.6, later: () => { const x = p.x + Math.sin(p.yaw) * 2, z = p.z + Math.cos(p.yaw) * 2; g.areaHit(x, z, 3.6, 1.5, 3, new Set()); g.blast(x, z, 3.8, p.wd.color, 44); } }) }],
    ['전설: 처형인', '체력 30% 이하인 적에게 피해가 60% 늘어납니다.', { m: (g, p, e) => (e.hp < e.max * 0.3 ? 1.6 : 1) }],
    ['전설: 영혼 폭풍', '적을 처치하면 유도 영혼 다섯이 날아갑니다.', { kill: (g, p, e) => { for (let i = 0; i < 5; i++) g.fireOwn('orb', i * 1.257, { dmg: 0.8, poise: 0.6, seek: true, v: 10, life: 2.5, from: e }); } }],
  ],
};
const memo = new Map(), WHERE = {}; FAMILY.forEach((f) => f.forEach((k, i) => (WHERE[k] = [f, i])));
export function graded(W, kind, r = 0) { // r: 등급 0~4
  if (!r) return W[kind]; const id = kind + r; if (memo.has(id)) return memo.get(id);
  // 계열 안에서 등급마다 다른 칸을 짚는다. 앞 등급에서 쓴 기술은 건너뛰어 다섯 등급이 모두 다르다
  const [f, i] = WHERE[kind], n = f.length, at = (s) => W[f[(i + s) % n]], trait = TRAITS[r][(i + f.length * 2 + kind.length) % TRAITS[r].length];
  const d = { ...W[kind], q: at(r).q, r: at(r + 1).r, ult: at(r + 2).ult, trait };
  if (n < 7) throw new Error('계열은 7종 이상이어야 합니다'); memo.set(id, d); return d;
}
export const FAMILIES = FAMILY;
