// 변종 몬스터 101종. 기본 골격 28가지에 색, 체형, 장식, 무기, 전용 공격, 특성을 종마다 다르게 얹는다
import * as THREE from 'three';
import { Builder, mat, PAT, cone, ball, torus, cyl, limb, sculpt, edge, rim, surf } from './geo.js';
import { rand, TAU } from './util.js';

const S = Math.sin, C = Math.cos, HP = Math.PI / 2;
// 이름 | 원형 | 색 | 색 강도 | 너비,키 | 장식:색 | 전용 공격 | 특성 | 등장 층 | 무기
const ROWS = `
불탄 해골 병사|skel|ff7a3a|.7|1,1|flame:ff6a1a|orb|burn|1|falchion
이끼 낀 해골|skel|7fb04a|.75|1.02,.98|mush:9adf5a|slam|venom|1|club
왕실 근위 해골|skel|ffd070|.6|1.08,1.1|crown:ffc04a|fan||2|claymore
피투성이 검투사|skel|ff4a4a|.7|1.14,1.04|spike:d8caa4|spin|rage|2|gladius
서릿발 해골|skel|8fd8ff|.8|1,1.06|crystal:9ce6ff|rays|chill|3|estoc
독화살 궁수|archer|8fe04a|.75|.98,1|arrows:7ab03a|pools|venom|1
얼음 저격수|archer|8fd0ff|.8|.94,1.12|crystal:9ce6ff|spiral|chill|2
화염 궁수|archer|ff8a3a|.7|1,1|flame:ff7a1a|fan|burn|2
유령 사냥꾼|archer|b080ff|.8|.96,1.08|halo:b080ff|vanish|swift|3
황금 방패병|guard|ffc850|.75|1.06,1.04|crown:ffc850|slam|armor|2|trident
가시 방패병|guard|b0604a|.7|1.1,1|spike:d8caa4|charge|armor|2|lance
수정 방패병|guard|c08aff|.8|1.04,1.04|crystal:c08aff|shards|armor|4|glaive
묘지기 구울|ghoul|8a94a4|.8|1.05,1.02|candle:ffb04a|raise|regen|1
피에 굶주린 구울|ghoul|e03a3a|.7|.98,1.04|spike:c8b48c|charge|leech|1
전기 구울|ghoul|7a9cff|.8|1,1.04|halo:8cb0ff|storm|volt|3
시체 거한|ghoul|a8a05a|.7|1.34,1.22|arrows:8a6a4a|slam|regen|2
쌍둥이 구울|ghoul|6ad0a0|.75|.94,.96|eyes:b0ffd0|leap|split|2
불의 사제|cultist|ff6a2a|.75|1,1.02|flame:ff7a1a|rays|burn|2
얼음 사제|cultist|8fd8ff|.8|1,1.04|crystal:9ce6ff|cage|chill|3
별을 읽는 자|cultist|6a7cff|.8|.98,1.1|halo:ffe08a|storm|volt|4
역병 사제|cultist|a0c83a|.75|1.06,1|mush:c8ff4a|pools|venom|2
피의 대사제|cultist|d02a3a|.75|1.08,1.12|horn:3a1a16|souls|leech|4
붉은 과부거미|spider|ff3a2a|.7|.9,.95|spike:1a1010|leap|venom|1
서리 거미|spider|9ce0ff|.85|1.02,1.05|crystal:9ce6ff|fan|chill|2
황금 거미|spider|ffc84a|.8|.86,.9|eyes:ffe08a|daggers|swift|3
폭탄 거미|spider|ff8a2a|.75|1.05,1.05|flame:ff7a1a|mine|boom|2
버섯 거미|spider|c07aff|.8|1.12,1.12|mush:e08aff|webs|regen|3
용암 폭사체|bloat|ff5a1a|.75|1.05,1.02|flame:ff6a1a||burn|2
냉기 폭사체|bloat|8fd8ff|.8|1.1,1.05|crystal:9ce6ff||chill|3
거대 폭사체|bloat|e08ac0|.7|1.35,1.25|mush:ffa0d0||split|3
핏빛 망령|wraith|ff4a5a|.8|1,1.04|horn:2a1010|drain2|leech|2
서리 망령|wraith|c8f0ff|.85|.96,1.1|crystal:9ce6ff|shards|chill|3
통곡하는 신부|wraith|f0d8ff|.85|.92,1.02|halo:ffd0f0|souls|swift|4
등불 망령|wraith|ffb84a|.8|1.02,1.06|candle:ffb04a|spiral|burn|3
수정 골렘|golem|b880ff|.8|1,1.03|crystal:c890ff|shards|armor|3
모래 골렘|golem|e8c080|.8|1.08,.98|shell:c8a060|gust|regen|2
황금 골렘|golem|ffc030|.85|1.04,1.02|crown:ffd060|rays|armor|5
폭풍 골렘|golem|7aa0ff|.8|1,1.08|halo:8cc0ff|storm|volt|4
그림자 기사|knight|8a5aff|.8|1,1.04|horn:1a1424|vanish|swift|3|odachi
성역의 기사|knight|fff0c0|.75|1.04,1.04|halo:ffe9a0|rays|regen|4|flamberge
피의 기사|knight|ff3030|.75|1.06,1.02|spike:d8caa4|spin|leech|2|executioner
빙벽 기사|knight|9cd8ff|.8|1.1,1.04|crystal:9ce6ff|cage|chill|4|maul
황혼의 용기사|knight|ff9a4a|.75|1.05,1.1|horn:c8a060|leap|burn|5|guandao
고블린 족장|gob|ffb040|.6|1.3,1.3|crown:ffc850|roarheal|rage|2|greataxe
고블린 도둑|gob|6a8aa0|.75|.88,.94|eyes:fff0a0|vanish|swift|1|dagger
고블린 창잡이|gob|c0a050|.65|.98,1.08|arrows:c89a4a|charge||1|javelin
버섯 고블린|gob|d06a5a|.7|1,.98|mush:ff7a6a|pools|venom|1|pick
고블린 해적|gob|5a90c0|.7|1.06,1.04|horn:d8caa4|bomb||2|cutlass
얼음 고블린|gob|a0dcff|.8|1,1|crystal:9ce6ff|fan|chill|2|sickles
고블린 화약왕|gobbom|ff5a3a|.7|1.22,1.2|crown:ff9a4a|pools|boom|3
고블린 독술사|gobbom|a0ff3a|.75|.98,1|mush:b0ff5a|mine|venom|2
고블린 불꽃놀이꾼|gobbom|ff7ad0|.7|.94,1|flame:ff8ae0|spiral|burn|2
서리 늑대|hound|b8e0ff|.85|1.08,1.08|crystal:9ce6ff|gust|chill|1
그림자 늑대|hound|7a5aff|.8|1,1.04|eyes:c080ff|vanish|swift|2
삼안 마견|hound|ff4a6a|.75|1.14,1.12|eyes:ff6a4a|ray|burn|3
뼈 등 사냥개|hound|e0d0a8|.8|1.06,1.02|spike:e8dcc0|leap|armor|1
역병 들개|hound|9ab84a|.75|.98,1|mush:c8ff4a|orb|venom|1
서리 박쥐|bat|9ce0ff|.85|1,1|crystal:9ce6ff|fan|chill|1
흑요 박쥐|bat|6a5a8a|.8|1.3,1.25|horn:1a1424|daggers|swift|2
전기 박쥐|bat|ffe04a|.8|1.02,1|halo:fff08a|ray|volt|2
화염 박쥐|bat|ff8a2a|.8|1.04,1.04|flame:ff7a1a|orb|burn|1
용암 슬라임|slime|ff5a1a|.9|1.05,1.05|flame:ff6a1a|pools|burn|1
얼음 슬라임|slime|7fd0ff|.9|1.02,1.1|crystal:bfeaff|shards|chill|1
왕 슬라임|slime|b070ff|.9|1.6,1.6|crown:ffc850|slam|split|2
황금 슬라임|slime|ffc830|.9|.85,.9|halo:ffe08a|gust|swift|3
버섯 슬라임|slime|e06a7a|.9|1.1,1.05|mush:ffb0a0|mine|venom|1
진흙 슬라임|slime|9a7a50|.9|1.25,1|shell:7a6040|leap|regen|1
푸른 임프|imp|5a8aff|.8|.96,1|halo:7ab0ff|storm|volt|2
숲의 임프|imp|7ac04a|.8|.98,.98|mush:c8ff7a|roots|venom|2
흰 임프|imp|e8e0f0|.85|1,1.06|crystal:cfe8ff|shards|chill|3
큰뿔 임프|imp|d06aff|.8|1.18,1.18|horn:e0c890|leap|rage|4
불타는 눈|eye|ff6a2a|.8|1,1|flame:ff6a1a|pools|burn|3
얼어붙은 눈|eye|a0e0ff|.85|1.04,1.04|crystal:9ce6ff|cage|chill|4
황금 감시자|eye|ffd04a|.8|.92,.92|halo:ffe9a0|spiral|volt|3
충혈된 눈|eye|ff3a4a|.75|1.16,1.16|eyes:ff5a4a|souls|leech|4
검은 전갈|scorp|5a5a70|.85|1.12,1.08|shell:33303c|charge|armor|2
수정 전갈|scorp|a0a0ff|.85|1,1|crystal:b0b0ff|daggers|chill|3
불꽃 전갈|scorp|ff7a2a|.8|1.04,1.04|flame:ff7a1a|rays|burn|3
화염 마도사|mage|ff6a2a|.75|1,1.02|flame:ff7a1a|rays|burn|3|staff
시간 마도사|mage|c0a0ff|.8|.96,1.08|halo:e0c0ff|cage|swift|4|lantern
백골 음유시인|mage|ffd8a0|.7|1,1|candle:ffc06a|souls||3|harp
도박사 해골|mage|ff5a8a|.75|1.02,1.02|crown:ffc850|daggers|volt|4|cards
전기톱 광전사|berserk|ffc040|.7|1.08,1.04|spike:c0b8a8|spin|rage|3|saw
얼음 광전사|berserk|90d0ff|.8|1.1,1.08|crystal:9ce6ff|slam|chill|3|hatchets
피의 권투사|berserk|ff5050|.7|1.14,1.02|horn:d8caa4|charge|leech|4|tonfa
붉은 암살자|assassin|ff4a4a|.8|1,1.02|horn:2a1010|daggers|leech|3|sai
백색 닌자|assassin|f0f0ff|.85|.96,1|eyes:ff5a5a|fan|swift|3|kunai
독침 암살자|assassin|8ae04a|.8|.98,1.02|mush:b0ff5a|pools|venom|4|sickles
부두 주술사|shaman|c05aff|.75|1.04,1.04|candle:e08aff|raise|regen|3
눈보라 주술사|shaman|a8e4ff|.8|1,1.08|crystal:9ce6ff|shards|chill|4
천둥 주술사|shaman|ffe050|.75|1.02,1.04|halo:fff08a|storm|volt|4
눈 덮인 벌레|worm|d8ecff|.85|1.05,1.05|crystal:bfeaff|shards|chill|3
용암 벌레|worm|ff5a1a|.8|1.12,1.1|flame:ff6a1a|pools|burn|3
황금 미믹|mimic|ffd040|.7|1.1,1.05|crown:ffd060|daggers|rage|3
저주받은 미믹|mimic|9a5aff|.8|1,1|candle:c08aff|vanish|leech|4
설원의 황소|mino|c0dcf0|.75|1.02,1.02|crystal:9ce6ff|gust|chill|3|maul
불꽃 황소|mino|ff6a2a|.65|1,1.02|flame:ff6a1a|rays|burn|4|anchor
벚꽃 고목|treant|ffa0c8|.55|.98,1.02|mush:ffc0e0|souls|regen|3
불타는 고목|treant|ff6a1a|.65|1,1.04|flame:ff6a1a|pools|burn|4
화산 가고일|garg|ff7a3a|.75|1.02,1.02|flame:ff6a1a|storm|burn|4
수정 가고일|garg|a0b0ff|.85|1,1.04|crystal:b0c0ff|spiral|armor|5`.trim().split('\n').map((l) => l.split('|'));
export const SPECIES_N = ROWS.length;

const BAR = { skel: 2.2, archer: 2.2, guard: 2.35, ghoul: 2.1, cultist: 2.2, knight: 2.75, wraith: 2.5 }, HT = { knight: 1.35, wraith: 1.4 }, SC = { skel: 1, archer: 1, guard: 1.08, ghoul: 1, cultist: 1, knight: 1.16, wraith: 1.12, golem: 1, spider: 1.3, bloat: 1.1 };
const WK = { skel: 'rusty', archer: 'bow', guard: 'spear', wraith: 'scythe', knight: 'axe' };
export const BASE_WK = WK;
// 전용 공격. d: 피해, c: 색
const SPEC = (A) => ({
  orb: (d, c) => A('cast', 0.65, 0.1, 0.75, d, 13, 0.4, { shoot: 'orb', c2: c, v: 10, cd: 4, min: 3 }), fan: (d, c) => A('cast', 0.75, 0.1, 0.8, d, 13, 0.4, { shoot: 'orb', tri: true, c2: c, v: 9, cd: 5, min: 2.5 }), mine: (d) => A('cast', 1, 0.12, 0.9, d * 1.3, 13, 0.4, { shoot: 'mine', cd: 6 }),
  slam: (d) => A('over', 0.9, 0.13, 0.9, d * 1.5, 2.8, 0.7, { step: 4, slam: 2.2, cd: 4 }), spin: (d) => A('spin', 0.75, 0.25, 0.85, d * 1.2, 2.5, 3.2, { step: 7, cd: 4 }), charge: (d) => A('thrust', 0.8, 0.4, 0.9, d * 1.35, 2.2, 0.8, { step: 17, from: 8.5, line: true, cd: 5 }), leap: (d, c) => A('over', 0.75, 0.2, 1.3, d * 1.35, 0, 0, { act: 'leap', H: 2.4, T: 0.85, R: 2, c2: c, cd: 5.5, min: 2 }),
  rays: (d, c) => A('over', 0.95, 0.2, 0.9, d * 1.2, 14, 0.4, { act: 'rays', n: 2, sp: 0.5, c2: c, cd: 7, min: 2 }), roots: (d, c) => A('roar', 0.9, 0.2, 0.9, d * 1.2, 14, 0.4, { act: 'roots', cd: 6, min: 2 }), pools: (d, c) => A('roar', 0.9, 0.2, 0.9, d * 1.2, 0, 0, { act: 'pools', n: 3, c2: c, cd: 7 }), cage: (d, c) => A('cast', 1, 0.2, 0.9, d * 1.2, 0, 0, { act: 'cage', c2: c, cd: 9 }),
  shards: (d, c) => A('roar', 0.95, 0.2, 0.9, d * 0.9, 14, 0.4, { act: 'shards', cd: 7 }), spiral: (d, c) => A('cast', 0.85, 0.15, 1.2, d * 0.85, 0, 0, { act: 'spiral', n: 12, c2: c, cd: 8 }), souls: (d, c) => A('cast', 0.85, 0.12, 0.8, d * 0.9, 0, 0, { act: 'souls', n: 3, c2: c, cd: 6 }), gust: (d) => A('cast', 0.8, 0.2, 0.8, d * 0.8, 0, 0, { act: 'gust', cd: 7 }), storm: (d) => A('roar', 0.85, 0.2, 0.9, d * 1.1, 0, 0, { act: 'storm', n: 3, cd: 8 }),
  ray: (d) => A('cast', 0.95, 0.12, 0.8, d * 1.3, 14, 0.4, { act: 'ray', line: true, cd: 5 }), daggers: (d) => A('toss', 0.7, 0.15, 0.8, d * 0.7, 0, 0, { act: 'daggers', cd: 7, min: 2.5 }), webs: (d) => A('claw', 0.7, 0.12, 0.8, d * 0.5, 0, 0, { act: 'webs', cd: 8, min: 3 }), bomb: (d) => A('over', 0.75, 0.12, 0.8, d * 1.3, 12, 0.4, { act: 'bomb', cd: 5, min: 3 }), vanish: (d) => A('cast', 0.6, 0.15, 0.7, d * 0.7, 0, 0, { act: 'vanish', cd: 8, near: 4 }),
  raise: (d, c) => A('roar', 1, 0.2, 0.9, 0, 0, 0, { act: 'raise', kind: 'skel', n: 1, k: 0.35, c2: c, cd: 14 }), roarheal: () => A('roar', 0.9, 0.2, 0.8, 0, 0, 0, { act: 'heal', cd: 9, need: true }), drain2: (d) => A('roar', 0.8, 1.4, 0.8, d * 0.25, 0, 0, { act: 'drain', cd: 10 }),
});
const TRAIT = { swift: { spd: 1.28, hp: 0.9 }, armor: { hp: 1.15 }, rage: { hp: 1.08 }, split: { hp: 1.1 } };
export function species(FOES, A) {
  const X = SPEC(A), out = {}; ROWS.forEach(([name, base, col, m, size, acc, sp, tr, lv, wk], i) => {
    const b = FOES[base], [w, h] = size.split(',').map(Number), big = (w * w * h) ** 0.55, q = TRAIT[tr] ?? {}, c = parseInt(col, 16), avg = b.atks.reduce((s, a) => s + a.dmg, 0) / b.atks.length, d = Math.min(24, Math.max(12, avg)), [ak, ac] = acc.split(':'), S0 = b.scale ?? SC[base] ?? 1;
    out['v' + i] = { ...b, name, base, variant: true, lv: +lv, tint: c, tm: +m, wide: [w, h], acc: ak, accC: parseInt(ac, 16), glow: c, hp: Math.round(b.hp * big * (q.hp ?? 1) * 1.05), spd: b.spd * (q.spd ?? 1) / Math.sqrt(big), r: b.r * Math.sqrt(w), poise: b.poise * big, xp: Math.round(b.xp * 1.2), gold: Math.round(b.gold * 1.2), bar: (b.bar ?? BAR[base] ?? 2.2) * h + (ak === 'flame' || ak === 'crown' || ak === 'halo' || ak === 'candle' ? 0.18 : 0), h: (b.h ?? HT[base] ?? 1.15) * h, blood: b.blood ?? (base === 'ghoul' || base === 'cultist' ? 0x7a0e08 : undefined), trait: tr || null, armor: tr === 'armor' ? 0.72 : b.armor, split: tr === 'split' ? 'v' + i : b.split === 'slimelet' && tr !== 'split' ? null : b.split, wk: wk || b.wk || WK[base], atks: sp ? [...b.atks, X[sp](d, c)] : b.atks };
  }); return out;
}

// 색 입히기: 밝기는 남기고 색만 목표색으로 옮긴다
export function tint(rig, hex, k) { const c = new THREE.Color(hex), g = 1.9 / Math.max(c.r, c.g, c.b), a = 1 - k, L = [0.3 * k * g, 0.55 * k * g, 0.15 * k * g], t = [c.r, c.g, c.b], m = []; for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) m.push(t[r] * L[q] + (r === q ? a : 0)); rig.mat.userData.u.uHue.value.set(...m); }

// 장식 12가지
const cache = new Map(), em = (c, e = 3) => mat(c, 0.4, 0, e, 0), aim = (x, y, z) => { const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x, y, z).normalize())); return [e.x, e.y, e.z]; };
const tube = (p, r, n = 14) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((v) => new THREE.Vector3(...v))), n, r, 7);
const ACC = {
  horn: (b, c) => { const m = mat(c, 0.35, 0, 0, 1, PAT.bone); for (const k of [-1, 1]) for (let i = 0; i < 8; i++) { const f = (u) => [k * (0.07 + u * 0.17 - u * u * 0.05), 0.0 + u * u * 0.3, 0.02 - u * 0.12 + u * u * 0.18], p = f(i / 8), q = f((i + 1) / 8), d = q.map((v, j) => v - p[j]); b.add(cyl(0.036 * (1 - (i + 1) / 8) + 0.001, 0.036 * (1 - i / 8) * 1.05, Math.hypot(...d) * 1.15, 8), m, { p: p.map((v, j) => (v + q[j]) / 2), r: aim(...d) }); } },
  crown: (b, c) => { const m = mat(c, 0.3, 1), j = em(0xff3a4a, 2.5); b.add(torus(0.115, 0.014, 7, 32), m, { p: [0, 0.01, 0], r: [HP, 0, 0], s: [1, 1.1, 1.8] }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.add(edge([[0, 0.026, 0.007], [0.05, 0.016, 0.006], [i % 2 ? 0.1 : 0.15, 0.001, 0.001]]), m, { p: [S(a) * 0.115, 0.015, C(a) * 0.127], r: [-HP, 0, a] }); if (!(i % 2)) b.add(ball(0.016, 10, 8), j, { p: [S(a) * 0.122, 0.03, C(a) * 0.134] }); } },
  halo: (b, c) => { const m = em(c, 2.6); b.add(torus(0.19, 0.012, 7, 44), m, { p: [0, 0.16, -0.03], r: [HP + 0.2, 0, 0] }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.add(cone(0.01, i % 3 ? 0.05 : 0.11, 5), m, { p: [S(a) * 0.23, 0.16 - C(a) * 0.04, -0.03 + C(a) * 0.225], r: aim(S(a), -0.2 * C(a), C(a)) }); } },
  flame: (b, c) => { const C1 = new THREE.Color(c), m = em(c, 2.4), m2 = em(new THREE.Color(1, 0.75, 0.3).lerp(C1, 0.3).getHex(), 3.4); for (let i = 0; i < 17; i++) { const a = i * 2.4, r = 0.028 + (i / 17) * 0.085, h = 0.26 - (i / 17) * 0.15, p = [S(a) * r, h * 0.35 - 0.02, C(a) * r - 0.03]; b.add(cone(0.032, h, 6), i % 3 ? m : m2, { p, r: [-0.25 - C(a) * 0.15, 0, -S(a) * 0.35] }); } },
  mush: (b, c) => { const st = mat(0xe0d4bc, 0.7, 0, 0, 1, PAT.skin), m = mat(c, 0.35, 0, 0.35, 0.5, PAT.skin), dot = mat(0xfff4dc, 0.6, 0, 0.3); [[0, 0, 0, 1], [0.1, -0.02, -0.04, 0.6], [-0.09, -0.02, -0.02, 0.72], [0.03, -0.01, -0.12, 0.5], [-0.05, 0, 0.09, 0.42]].forEach(([x, y, z, s], i) => { b.add(limb(0.032 * s, 0.024 * s, 0.13 * s, 8), st, { p: [x, y + 0.11 * s, z] }); b.add(sculpt((X, Y, Z) => [X * 0.1 * s, Math.max(-0.12, Y) * 0.075 * s, Z * 0.1 * s], 22, 14, [x, y + 0.115 * s, z]), m); for (let k = 0; k < 7; k++) { const a = k * 2.4 + i, v = 0.95 - k * 0.11, q = Math.sqrt(1 - v * v); b.add(ball(0.011 * s, 7, 5), dot, { p: [x + S(a) * q * 0.1 * s, y + 0.115 * s + v * 0.075 * s, z + C(a) * q * 0.1 * s] }); } }); },
  crystal: (b, c) => { const m = mat(c, 0.14, 0.1, 0.7, 0.3), m2 = em(c, 1.8); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = i ? 0.05 + (i % 3) * 0.035 : 0, h = 0.21 - i * 0.012, l = 0.35 + (i % 3) * 0.2; b.add(new THREE.OctahedronGeometry(1), i % 4 ? m : m2, { p: [S(a) * r, h * 0.45, C(a) * r], s: [0.03 + (i % 2) * 0.009, h, 0.03], r: [C(a) * l * (i ? 1 : 0), 0, -S(a) * l * (i ? 1 : 0)] }); } },
  spike: (b, c) => { const m = mat(c, 0.4, 0, 0, 1, PAT.bone); for (let i = 0; i < 9; i++) { const x = ((i % 3) - 1) * 0.095, z = -0.02 - (i / 3 | 0) * 0.02, y = 0.09 - (i / 3 | 0) * 0.12, h = 0.24 - Math.abs(x) * 0.7 - (i / 3 | 0) * 0.03; b.add(cone(0.024, h, 7), m, { p: [x * 1.25, y + 0.06, z - 0.05], r: aim(x * 5, 0.75, -0.75) }); } },
  shell: (b, c) => { const m = mat(c, 0.42, 0.2, 0, 1, PAT.plate), m2 = mat(new THREE.Color(c).multiplyScalar(0.5).getHex(), 0.5, 0.2, 0, 1, PAT.plate); b.add(sculpt((x, y, z) => { const r = 0.25 * (1 + 0.035 * Math.abs(S(x * 9)) * Math.abs(S(y * 9))); return [x * r, y * r * 1.1, z < 0 ? z * r * 0.62 : z * 0.02]; }, 34, 24, [0, 0, 0]), m); b.add(torus(0.25, 0.024, 8, 40), m2, { s: [1, 1.1, 1] }); for (let i = 0; i < 7; i++) { const a = i * 0.9; b.add(cone(0.026, 0.075, 6), m2, { p: i ? [S(a) * 0.13, C(a) * 0.14, -0.15] : [0, 0, -0.17], r: [-HP, 0, 0] }); } },
  arrows: (b, c) => { const w = mat(0x5a3c22, 0.8), f = mat(c, 0.8), i0 = mat(0x3c3c42, 0.4, 0.9); [[-0.1, 0.1, 0.5, 0.3], [0.05, 0.16, 0.25, -0.2], [0.12, 0.02, 0.6, -0.5], [-0.04, -0.04, 0.35, 0.1], [0.02, 0.07, 0.8, 0.45]].forEach(([x, y, rx, ry]) => { const d = [S(ry) * C(rx), S(rx), -C(ry) * C(rx)], at = (t) => [x + d[0] * t, y + d[1] * t, d[2] * t]; b.add(cyl(0.0075, 0.0075, 0.42, 6), w, { p: at(0.16), r: aim(...d) }); for (let k = 0; k < 3; k++) b.add(new THREE.BoxGeometry(0.004, 0.085, 0.03), f, { p: at(0.33), r: aim(...d).map((v, j) => v + (j === 1 ? k * 1.05 : 0)) }); b.add(ball(0.013, 7, 5), i0, { p: at(0) }); }); },
  candle: (b, c) => { const w = mat(0xe8dcc0, 0.5, 0, 0.12, 0.6), f = em(c, 6); for (let i = 0; i < 6; i++) { const a = i * 1.15, r = i ? 0.075 : 0, h = 0.14 - i * 0.012; b.add(cyl(0.02, 0.026, h, 10), w, { p: [S(a) * r, h / 2 - 0.02, C(a) * r - 0.01] }); b.add(ball(0.03, 10, 6), w, { p: [S(a) * r, -0.015, C(a) * r - 0.01], s: [1.2, 0.4, 1.2] }); b.add(cone(0.0125, 0.055, 7), f, { p: [S(a) * r, h + 0.012, C(a) * r - 0.01] }); } },
  eyes: (b, c) => { const m = em(c, 5), l = mat(0x120a10, 0.4); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.03 + Math.sqrt(i) * 0.042, q = 0.026 - i * 0.0012, y = 0.02 - r * r * 1.6; b.add(ball(q * 1.45, 12, 9), l, { p: [S(a) * r, y - 0.006, C(a) * r] }); b.add(ball(q, 12, 9), m, { p: [S(a) * r, y + 0.018, C(a) * r] }); } },
};
const HEAD = new Set(['horn', 'crown', 'halo', 'flame', 'mush', 'candle', 'eyes']);
// 붙일 자리: [뼈, y, z, 크기, x 회전]
const H0 = ['head', 0.215, 0, 1, 0], B0 = ['chest', 0.2, -0.13, 1, 0];
const AT = {
  hound: [['head', 0.1, 0.0, 0.8, -0.2], [0, 0.19, 0.05, 0.95, 0.9]], bat: [['head', 0.09, 0, 0.7, 0], [0, 0.02, -0.09, 0.75, 0.2]], slime: [[1, 0.27, 0, 1.25, 0], [1, 0.24, -0.12, 1.3, 0.5]], eye: [['head', 0.3, 0, 1.3, 0], [0, 0.18, -0.24, 1.2, 0.3]], worm: [[7, 0.27, 0, 1.5, 0], [5, 0.1, -0.27, 1.4, 0.1]], mimic: [[1, 0.32, 0.32, 1.5, 0], [1, 0.32, 0.2, 1.4, 0.9]], spider: [['s', 0.62, 0.2, 0.9, 0], ['s', 0.86, -0.4, 1.3, 0.9]], scorp: [['s', 0.6, 0.18, 0.9, 0], ['s', 0.6, -0.14, 1.1, 1]],
  wraith: [['head', 0.27, -0.02, 1.1, 0], B0], cultist: [['head', 0.26, -0.03, 1.1, 0], B0], shaman: [['head', 0.26, -0.03, 1.05, 0], B0], assassin: [['head', 0.27, -0.02, 1.1, 0], B0], knight: [['head', 0.27, -0.01, 1.15, 0], ['chest', 0.2, -0.2, 1.25, 0]], golem: [['head', 0.2, 0, 1.5, 0], ['chest', 0.32, -0.3, 1.9, 0.2]], frost: [['head', 0.2, 0, 1.5, 0], ['chest', 0.32, -0.3, 1.9, 0.2]], mino: [['head', 0.2, 0, 1.3, 0], ['chest', 0.24, -0.23, 1.6, 0]], garg: [['head', 0.2, 0, 1.05, 0], ['chest', 0.2, -0.17, 1.35, 0]], treant: [['head', 0.31, 0.03, 1.3, 0], ['chest', 0.3, -0.26, 1.7, 0]], bloat: [H0, ['chest', 0.16, -0.17, 1.3, 0]], berserk: [['head', 0.24, 0, 1, 0], B0], mage: [['head', 0.24, 0, 1.05, 0], B0], guard: [['head', 0.25, 0, 1, 0], B0], gob: [['head', 0.23, 0, 0.95, 0], B0], gobbom: [['head', 0.22, 0, 0.95, 0], ['chest', 0.12, -0.34, 1, 0]],
};
export function dress(rig, def, material) {
  const key = def.acc + def.accC; if (!cache.has(key)) { const b = new Builder(); ACC[def.acc](b, def.accC); cache.set(key, b.build()); }
  const back = !HEAD.has(def.acc), [bn, y, z, s, rx] = (AT[def.base] ?? [H0, B0])[back ? 1 : 0], m = new THREE.Mesh(cache.get(key), material); m.castShadow = true;
  let bone, oy = y, oz = z; if (bn === 's') { bone = rig.bones[back && def.base === 'spider' ? 1 : 0]; const I = rig.mesh.skeleton.boneInverses[rig.bones.indexOf(bone)].elements; oy += I[13]; oz += I[14]; } else bone = typeof bn === 'number' ? rig.bones[bn] : rig.bone(bn);
  m.position.set(0, oy, oz); m.scale.setScalar(s); m.rotation.x = back ? (def.acc === 'crystal' ? -0.75 + rx * 0.7 : rx) : rx; bone.add(m); tint(rig, def.tint, def.tm); rig.root.scale.x *= def.wide[0]; rig.root.scale.z *= def.wide[0]; rig.root.scale.y *= def.wide[1]; return m;
}
// 층마다 명단을 새로 뽑는다. 아직 잡지 못한 종을 먼저 내보낸다
export function roster(FOES, floor, kills = {}, few = false, only = null) {
  const L = Object.keys(FOES).filter((k) => FOES[k].variant && FOES[k].lv <= floor && (!only || FOES[k].lurk || only.has(FOES[k].base))).map((k) => [(kills[k] ? 1 : 0) + rand(0, 0.6), k]).sort((a, b) => a[0] - b[0]).map((v) => v[1]), el = L.filter((k) => FOES[k].elite), no = L.filter((k) => !FOES[k].elite && !FOES[k].lurk); return { common: no.slice(0, few ? 7 : 11), elite: el.slice(0, few ? 2 : 4), mimic: L.find((k) => FOES[k].lurk) };
}
