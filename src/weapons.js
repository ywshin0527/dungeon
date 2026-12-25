// 무기 6종의 동작 · 기술 · 고유 능력. 수치 조정은 이 파일에서 한다.
import { NEW, UNIQUE3 } from './arsenal.js';
import { graded } from './grades.js';
import { clip, POSE } from './rig.js';
import { more, UNIQUE2 } from './weapons2.js';

// 좌우를 뒤집은 자세 (쌍검의 왼손 공격)
const mir = (q) => { const o = {}; for (const k in q) { if (k === 'lift') { o.lift = q.lift; continue; } const n = /R$/.test(k) ? k.replace(/R$/, 'L') : /L$/.test(k) ? k.replace(/L$/, 'R') : k; o[n] = [q[k][0], -q[k][1], -q[k][2]]; } return o; };
const mirror = (p) => ({ w: mir(p.w), h: mir(p.h), f: p.f && mir(p.f) });
POSE.slashLL = mirror(POSE.slashR);
POSE.cross = {
  w: { spine: [-0.1, 0, 0], chest: [-0.18, 0, 0], shR: [-1.6, -1.1, 0], elR: [-0.9, 0, 0], haR: [0.8, 0, 0], shL: [-1.6, 1.1, 0], elL: [-0.9, 0, 0], haL: [0.8, 0, 0], thL: [0.45, 0, 0.08], knL: [0.3, 0, 0], thR: [-0.5, 0, -0.08], knR: [0.7, 0, 0] },
  h: { spine: [0.28, 0, 0], chest: [0.25, 0, 0], head: [-0.4, 0, 0], shR: [-1.15, 0.75, 0], elR: [-0.15, 0, 0], haR: [1.2, 0, 0], shL: [-1.15, -0.75, 0], elL: [-0.15, 0, 0], haL: [1.2, 0, 0], thR: [0.5, 0, -0.08], knR: [0.25, 0, 0], thL: [-0.65, 0, 0.08], knL: [0.75, 0, 0] } };
POSE.jab = { // 창 찌르기: 두 손으로 밀어 넣는다
  w: { ...POSE.thrust.w, shL: [-0.9, -0.55, 0], elL: [-0.8, 0, 0] },
  h: { ...POSE.thrust.h, shL: [-1.0, -0.5, 0], elL: [-0.35, 0, 0] } };
POSE.toss = { w: { ...POSE.over.w, shL: [-1.4, 0.2, 0], elL: [-0.2, 0, 0] }, h: { ...POSE.over.h, shR: [-1.35, 0.2, 0], shL: [0.4, 0, 0.4], elL: [-0.6, 0, 0] } };

const a = (pose, tw, ta, tr, dmg, reach, arc, step, cost, poise, o = {}) => ({ c: clip(pose, tw, ta, tr), dmg, reach, arc, step, cost, poise, ...o });
const G1 = [[-0.35, -0.15, -0.24], [-0.95, 0, 0], [0.4, 0, 0], [-0.25, 0.1, 0.28], [-0.7, -0.5, 0], [0, 0, 0]];

const HR = (o, h) => ({ ...o, haR: h, haL: h });
POSE.punchR = { w: HR(POSE.thrust.w, [0, 0, 0]), h: { ...HR(POSE.thrust.h, [0, 0, 0]), shL: [-0.7, 0, 0.25], elL: [-1.9, 0, 0] } };
POSE.punchL = mirror(POSE.punchR);
POSE.upper = { w: { ...POSE.punchR.w, spine: [0.4, -0.4, 0], shR: [0.2, -0.1, -0.2], elR: [-1.2, 0, 0], lift: -0.08 }, h: { ...POSE.punchR.h, spine: [-0.2, 0.3, 0], shR: [-2.7, 0.1, 0], elR: [-0.5, 0, 0], lift: 0.18 } };
const F2 = [[-0.75, -0.25, -0.2], [-1.7, 0, 0], [0, 0, 0], [-0.75, 0.25, 0.2], [-1.7, 0, 0], [0, 0, 0]];

export const WEAPONS = {
  sword: {
    name: '장검', atk: 12, color: 0xff7a28, css: '#ff9a4a', style: '균형 잡힌 3연속 베기', passive: ['반격', '완벽 회피 뒤 3초 안에 맞히면 피해가 70% 늘어납니다.'], guard: G1,
    combo: [a('slashR', 0.13, 0.1, 0.34, 1, 2.65, 1.25, 3.2, 9, 1), a('slashL', 0.12, 0.1, 0.34, 1.1, 2.65, 1.25, 3.2, 9, 1), a('over', 0.24, 0.11, 0.42, 1.85, 2.9, 0.85, 4.6, 13, 2.2, { big: true })],
    heavy: a('over', 0.46, 0.11, 0.48, 2.9, 3.1, 0.95, 5.5, 28, 4, { big: true, slam: 2.2 }),
    ult: { id: 'swords', name: '천검 강림', desc: '거대한 불꽃 검 10자루가 적들 위로 쏟아집니다.' },
    q: { id: 'spin', name: '회오리 베기', cd: 7, desc: '이동하며 주위를 4번 벱니다.' }, r: { id: 'wave', name: '잿불 검기', cd: 10, desc: '적을 꿰뚫는 불꽃 검기를 날립니다.' } },
  great: {
    name: '대검', atk: 19, color: 0xff4a26, css: '#ff6a45', style: '느리지만 넓고 묵직한 베기', passive: ['불굴', '공격 중에는 밀려나지 않고 받는 피해가 30% 줄어듭니다.'], guard: [[-0.55, -0.25, -0.3], [-1.75, 0, 0], [0.05, 0, 0], [-0.1, 0.1, 0.3], [-0.6, -0.4, 0], [0, 0, 0]],
    combo: [a('slashR', 0.29, 0.14, 0.42, 1.3, 3.5, 1.5, 4, 16, 2.8, { big: true }), a('slashL', 0.27, 0.14, 0.42, 1.35, 3.5, 1.5, 4, 16, 2.8, { big: true }), a('over', 0.4, 0.12, 0.55, 2.3, 3.6, 0.8, 5, 22, 5, { big: true, slam: 2.6 })],
    heavy: a('over', 0.66, 0.12, 0.6, 3.5, 3.8, 0.9, 6.5, 34, 8, { big: true, slam: 3.4 }),
    ult: { id: 'fall', name: '천붕참', desc: '하늘에서 떨어지며 세 겹의 충격파를 일으킵니다.' },
    q: { id: 'fissure', name: '대지 가르기', cd: 8, desc: '앞으로 폭발이 줄지어 솟구칩니다.' }, r: { id: 'leap', name: '유성 낙하', cd: 12, desc: '뛰어올라 넓은 범위를 내려찍습니다. 공중에서는 무적입니다.' } },
  dual: {
    name: '쌍검', atk: 8.5, color: 0x9a5cff, css: '#b88aff', style: '아주 빠른 5연속 난무', passive: ['암습', '적의 등을 맞히면 반드시 치명타가 됩니다.'], guard: [[-0.5, -0.1, -0.28], [-1.15, 0, 0], [0.95, 0, 0], [-0.5, 0.1, 0.28], [-1.15, 0, 0], [0.95, 0, 0]],
    combo: [a('slashR', 0.07, 0.07, 0.24, 0.72, 2.3, 1.2, 3, 5, 0.6), a('slashLL', 0.06, 0.07, 0.24, 0.72, 2.3, 1.2, 3, 5, 0.6), a('slashR', 0.06, 0.07, 0.24, 0.78, 2.3, 1.2, 3, 5, 0.6), a('slashLL', 0.06, 0.07, 0.24, 0.78, 2.3, 1.2, 3, 5, 0.6), a('cross', 0.13, 0.08, 0.32, 1.75, 2.5, 1.2, 5, 9, 1.6, { big: true })],
    heavy: a('cross', 0.28, 0.09, 0.36, 3.2, 2.7, 1.3, 9, 22, 3, { big: true }),
    ult: { id: 'blink', name: '천영난무', desc: '적 사이를 순간이동하며 12번 벱니다. 모두 치명타입니다.' },
    q: { id: 'dash', name: '그림자 돌진', cd: 4.5, desc: '적을 통과하며 베고, 지나가는 동안 무적입니다.' }, r: { id: 'knives', name: '칼날 폭풍', cd: 9, desc: '관통하는 단검 9개를 부채꼴로 던집니다.' } },
  axe: {
    name: '도끼', atk: 14.5, color: 0xff2a2a, css: '#ff5a50', style: '출혈을 쌓는 거친 베기', passive: ['출혈', '맞힐 때마다 출혈이 쌓이고, 5번 쌓이면 크게 터집니다.'], guard: [[-0.25, -0.15, -0.3], [-0.7, 0, 0], [0.55, 0, 0], [-0.3, 0.1, 0.3], [-0.9, -0.4, 0], [0, 0, 0]],
    combo: [a('slashR', 0.18, 0.11, 0.36, 0.96, 2.6, 1.35, 3.6, 11, 1.5), a('slashL', 0.17, 0.11, 0.36, 0.98, 2.6, 1.35, 3.6, 11, 1.5), a('over', 0.28, 0.11, 0.44, 1.7, 2.7, 0.9, 5, 15, 3, { big: true })],
    heavy: a('over', 0.5, 0.11, 0.5, 2.7, 2.9, 1, 6.5, 28, 5, { big: true, bleed: 3 }),
    ult: { id: 'maelstrom', name: '핏빛 소용돌이', desc: '적을 끌어당기며 회전하고, 맞힐 때마다 회복합니다.' },
    q: { id: 'throw', name: '도끼 던지기', cd: 6, desc: '도끼가 날아갔다 돌아오며 두 번 벱니다.' }, r: { id: 'rage', name: '피의 포효', cd: 16, desc: '7초 동안 공격력이 30% 오르고 피해의 5%를 체력으로 흡수합니다.' } },
  spear: {
    name: '창', atk: 14, color: 0x4ab4ff, css: '#7cc8ff', style: '사거리가 가장 긴 찌르기', passive: ['창끝', '먼 거리에서 창끝으로 맞히면 피해가 35% 늘어납니다.'], guard: [[-0.3, -0.1, -0.22], [-0.95, 0, 0], [0.5, 0, 0], [-0.7, -0.35, 0.1], [-0.9, 0, 0], [0, 0, 0]],
    combo: [a('jab', 0.13, 0.08, 0.3, 1, 4, 0.36, 1.2, 9, 1.4), a('jab', 0.11, 0.08, 0.3, 1.05, 4, 0.36, 1.2, 9, 1.4), a('slashR', 0.2, 0.12, 0.4, 1.4, 3.6, 1.35, 1.5, 13, 2.8, { big: true })],
    heavy: a('jab', 0.42, 0.1, 0.45, 2.8, 4.9, 0.42, 10, 26, 4, { big: true }),
    ult: { id: 'beam', name: '뇌룡 관통', desc: '일직선을 꿰뚫는 거대한 번개를 쏟아 냅니다.' },
    q: { id: 'charge', name: '돌격', cd: 6.5, desc: '창을 앞세워 돌진하며 적을 밀어냅니다.' }, r: { id: 'bolt', name: '번개 창', cd: 9, desc: '번개가 적에게서 적으로 최대 5번 튑니다.' } },
  hammer: {
    name: '망치', atk: 17, color: 0xffc640, css: '#ffd060', style: '자세를 무너뜨리는 강타', passive: ['분쇄', '자세가 무너진 적에게 주는 피해가 두 배가 됩니다.'], guard: [[0.05, -0.1, -0.3], [-0.5, 0, 0], [1.05, 0, 0], [-0.25, 0.1, 0.3], [-0.8, -0.4, 0], [0, 0, 0]],
    combo: [a('slashR', 0.25, 0.12, 0.4, 1.12, 2.7, 1.2, 3.8, 13, 3.6, { big: true }), a('slashL', 0.24, 0.12, 0.4, 1.15, 2.7, 1.2, 3.8, 13, 3.6, { big: true }), a('over', 0.38, 0.11, 0.5, 2.1, 2.8, 0.8, 4.6, 19, 6.5, { big: true, slam: 2.4 })],
    heavy: a('over', 0.62, 0.11, 0.55, 3, 3, 0.9, 5.5, 32, 11, { big: true, slam: 3.2 }),
    ult: { id: 'colossus', name: '천신의 망치', desc: '집채만 한 망치로 내리쳐 모든 자세를 무너뜨립니다.' },
    q: { id: 'quake', name: '지진', cd: 8, desc: '주위 5m의 땅을 울려 적의 자세를 크게 깎습니다.' }, r: { id: 'storm', name: '천둥 심판', cd: 13, desc: '주위 적에게 벼락을 7번 떨어뜨립니다.' } },
  scythe: {
    name: '낫', atk: 13, color: 0x3fe0c0, css: '#6df0d4', style: '가장 넓게 휩쓰는 수확', passive: ['영혼 수확', '체력 35% 이하인 적에게 피해 +50%, 처치하면 체력을 4% 회복합니다.'], guard: [[-0.4, -0.25, -0.28], [-1.2, 0, 0], [0.3, 0, 0], [-0.55, -0.2, 0.2], [-0.9, 0, 0], [0, 0, 0]],
    combo: [a('slashR', 0.19, 0.13, 0.38, 1.05, 3.3, 1.75, 3, 11, 1.4), a('slashL', 0.18, 0.13, 0.38, 1.1, 3.3, 1.75, 3, 11, 1.4), a('spin', 0.24, 0.16, 0.42, 1.65, 3.5, 3.2, 3, 15, 2.4, { big: true })],
    heavy: a('spin', 0.48, 0.16, 0.5, 2.9, 3.9, 3.2, 4, 28, 4.5, { big: true }),
    ult: { id: 'harvest', name: '사신의 만찬', desc: '거대한 낫 네 자루가 주위를 돌며 모두 베어 냅니다.' },
    q: { id: 'reap', name: '사슬 수확', cd: 7, desc: '앞쪽 8m 안의 적을 끌어와 벱니다.' }, r: { id: 'souls', name: '떠도는 영혼', cd: 10, desc: '적을 쫓아가는 영혼 7개를 풀어 놓습니다.' } },
  staff: {
    name: '지팡이', atk: 11, color: 0x5a8cff, css: '#8fb0ff', range: 13, style: '멀리서 쏘는 마력탄', passive: ['마력 순환', '마력탄이 맞을 때마다 기술 대기 시간이 0.35초 줄어듭니다.'], guard: [[-0.45, -0.1, -0.22], [-1.0, 0, 0], [0.1, 0, 0], [-0.3, 0.1, 0.3], [-0.9, -0.4, 0], [0, 0, 0]],
    combo: [a('slashR', 0.17, 0.09, 0.28, 1.05, 9, 0.4, 0.6, 7, 0.9, { fire: 'orb' }), a('slashL', 0.16, 0.09, 0.28, 1.05, 9, 0.4, 0.6, 7, 0.9, { fire: 'orb' }), a('over', 0.27, 0.1, 0.36, 0.75, 9, 0.4, 0.6, 11, 1, { fire: 'orb', n: 3, big: true })],
    heavy: a('over', 0.55, 0.1, 0.45, 2.2, 9, 0.4, 0, 26, 4, { fire: 'orb', size: 1.8, blow: 2.6, big: true }),
    ult: { id: 'cataclysm', name: '별의 종말', desc: '유성우 16발에 이어 거대한 운석이 떨어집니다.' },
    q: { id: 'nova', name: '빙결 파동', cd: 8, desc: '주위 5m의 적을 밀어내고 1.4초 동안 얼립니다.' }, r: { id: 'meteor', name: '운석 소환', cd: 10, desc: '적에게 운석 세 개를 떨어뜨립니다.' } },
  bow: {
    name: '활', atk: 12, color: 0x7dff6a, css: '#a5f58f', range: 15, hand: 'L', style: '빠르고 정확한 원거리 사격', passive: ['저격', '멀리 있는 적일수록 피해가 늘어납니다. (최대 +50%)'], guard: [[-0.4, 0, -0.15], [-0.9, 0, 0], [0.3, 0, 0], [-0.7, 0.1, 0.2], [-0.5, 0, 0], [0.4, 0, 0]],
    combo: [a('bow', 0.22, 0.06, 0.24, 1.15, 9, 0.4, 0, 7, 0.9, { fire: 'arrow' }), a('bow', 0.2, 0.06, 0.24, 1.15, 9, 0.4, 0, 7, 0.9, { fire: 'arrow' }), a('bow', 0.32, 0.06, 0.32, 0.8, 9, 0.4, 0, 11, 1, { fire: 'arrow', n: 3, big: true })],
    heavy: a('bow', 0.6, 0.06, 0.4, 3.1, 9, 0.4, 0, 24, 4, { fire: 'arrow', pierce: true, size: 1.7, big: true }),
    ult: { id: 'phoenix', name: '불사조의 화살', desc: '모든 것을 꿰뚫는 불사조 다섯 마리를 쏘아 보냅니다.' },
    q: { id: 'hop', name: '도약 사격', cd: 5, desc: '뒤로 뛰며 화살 5발을 쏩니다. 뛰는 동안 무적입니다.' }, r: { id: 'rain', name: '화살비', cd: 10, desc: '넓은 범위에 화살을 쏟아붓습니다.' } },
  fist: {
    name: '건틀릿', atk: 10, color: 0xff9a2a, css: '#ffb45c', hand: 'B', style: '쉴 새 없이 몰아치는 연타', passive: ['연격', '연속으로 맞힐수록 피해가 4%씩, 최대 40%까지 늘어납니다.'], guard: F2,
    combo: [a('punchR', 0.07, 0.06, 0.22, 0.72, 2.2, 0.95, 3.5, 5, 0.9), a('punchL', 0.06, 0.06, 0.22, 0.72, 2.2, 0.95, 3.5, 5, 0.9), a('punchR', 0.06, 0.06, 0.22, 0.76, 2.2, 0.95, 3.5, 5, 0.9), a('punchL', 0.06, 0.06, 0.22, 0.76, 2.2, 0.95, 3.5, 5, 0.9), a('upper', 0.14, 0.08, 0.32, 1.8, 2.3, 1, 4, 9, 3.2, { big: true })],
    heavy: a('punchR', 0.36, 0.08, 0.38, 3.1, 2.7, 1, 11, 22, 6, { big: true }),
    ult: { id: 'hundred', name: '백열권', desc: '눈에 보이지 않는 속도로 20번 때리고 크게 날려 버립니다.' },
    q: { id: 'ki', name: '기공파', cd: 6, desc: '적을 꿰뚫는 기의 덩어리를 쏩니다.' }, r: { id: 'flurry', name: '난타', cd: 9, desc: '짧은 순간에 10번 연속으로 때립니다.' } },
};
Object.assign(WEAPONS, more(a, G1, F2), NEW);
for (const k in WEAPONS) WEAPONS[k].kind = k;

// 속성: 색과 추가 효과. 고급 등급부터 붙는다
export const ELEMENTS = {
  fire: { name: '화염', color: 0xff5a1a, css: '#ff7a3c', desc: '맞은 적이 3초 동안 불탑니다.' },
  ice: { name: '서리', color: 0x7fdcff, css: '#9ce6ff', desc: '맞은 적이 느려지고, 5번 맞으면 얼어붙습니다. 군주는 느려지기만 합니다.' },
  volt: { name: '번개', color: 0x8c9cff, css: '#aab6ff', desc: '4번 맞힐 때마다 주위 적 3명에게 번개가 튑니다.' },
  venom: { name: '맹독', color: 0x86f03a, css: '#a4f266', desc: '독이 8번까지 쌓이며 4초 동안 피해를 줍니다.' },
  abyss: { name: '심연', color: 0xb03cff, css: '#c778ff', desc: '준 피해의 3%만큼 체력을 회복합니다.' },
  holy: { name: '신성', color: 0xffe9a0, css: '#fff0b8', desc: '치명타가 빛으로 터져 주위 적에게도 피해를 줍니다.' },
};
const EK = Object.keys(ELEMENTS), N = (t) => Object.fromEntries(t.split(',').map((n, i) => [EK[i], n]));
export const UNIQUE = {
  ...UNIQUE2, ...UNIQUE3,
  sword: N('업화검,서릿발,낙뢰검,독사의 혀,밤의 송곳니,여명'), great: N('용암 참마검,빙하 절단검,천둥 파쇄검,역병의 대검,거인의 무덤,심판의 대검'), dual: N('쌍둥이 불꽃,서리 송곳니,전광석화,전갈의 집게,그림자 자매,해와 달'),
  axe: N('화산 도끼,빙벽 도끼,벼락 도끼,썩은 이빨,피의 계약,성전사의 도끼'), spear: N('불사조의 깃,고드름 창,뇌룡의 뿔,독침창,심연의 촉수,빛의 기둥'), hammer: N('용광로 망치,만년설 망치,천둥 망치,역병의 종,별을 삼킨 망치,대성당의 종'),
  scythe: N('잿불 낫,겨울의 수확,폭풍의 낫,말벌 낫,영혼 포식자,천사의 낫'), staff: N('화룡의 지팡이,눈보라 지팡이,벼락 지팡이,늪지 지팡이,공허의 눈,별빛 지팡이'), bow: N('불새 활,설원의 활,폭풍의 활,독거미 활,그믐달 활,은하수 활'), fist: N('용의 주먹,빙결 권갑,뇌전 권갑,두꺼비 권갑,악마의 손,수호자의 손') };
// 장비한 무기의 정의에 속성 색을 입힌다
export const wdef = (it) => { const w = graded(WEAPONS, WEAPONS[it?.kind] ? it.kind : 'sword', it?.rarity ?? 0), e = ELEMENTS[it?.el]; return e ? { ...w, color: e.color, css: e.css, el: it.el } : w; };
