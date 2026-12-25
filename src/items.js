// 장비 · 강화 규칙 (렌더링과 무관한 순수 로직)
import { rand, pick, clamp } from './util.js';
import { WEAPONS, ELEMENTS, UNIQUE } from './weapons.js';

export const RARITY = [
  { name: '일반', color: '#b9b3a8' }, { name: '고급', color: '#6fbf5e' }, { name: '희귀', color: '#5b9cf0' }, { name: '영웅', color: '#b77bf2' }, { name: '전설', color: '#ff9a3c' }];
export const SLOTS = { weapon: '무기', helm: '투구', armor: '갑옷', ring: '반지' };
const NAMES = {
  weapon: { sword: ['장검', '기사검', '불씨검', '심판의 검'], axe: ['전투 도끼', '처형 도끼', '용뼈 도끼', '파멸 도끼'], great: ['대검', '참마검', '거인의 대검', '세계를 가른 검'], dual: ['쌍검', '송곳니 쌍검', '그림자 쌍검', '월식 쌍검'], spear: ['장창', '기병창', '뇌격창', '폭풍의 창'], hammer: ['전투 망치', '분쇄 망치', '산맥 망치', '천둥 망치'], scythe: ['낫'], staff: ['지팡이'], bow: ['사냥활'], fist: ['건틀릿'], rapier: ['레이피어'], katana: ['카타나'], mace: ['철퇴'], halberd: ['미늘창'], whip: ['채찍'], crossbow: ['석궁'], tome: ['마도서'], chakram: ['차크람'], saw: ['톱날검'], shield: ['방패검'] },
  helm: ['철 투구', '감시자 투구', '망령 투구', '왕의 투구'], armor: ['사슬 갑옷', '판금 갑옷', '흑철 갑옷', '심연 갑옷'], ring: ['구리 반지', '은 반지', '핏빛 반지', '별빛 반지'] };
const PRE = ['낡은', '단단한', '빛나는', '저주받은', '불멸의'];
export const AFFIX = { crit: ['치명타 확률', '%', 3, 7], cdmg: ['치명타 피해', '%', 12, 28], aspd: ['공격 속도', '%', 3, 8], leech: ['흡혈', '%', 1, 2.5], hp: ['최대 체력', '', 10, 24], dr: ['방어력', '', 3, 7], cdr: ['기술 가속', '%', 4, 9], gold: ['골드 획득', '%', 8, 20] };
export const MAX_PLUS = 15;
let uid = Date.now() % 1e9;

export function makeItem(floor, rarity, slot = pick(['weapon', 'weapon', 'weapon', 'helm', 'armor', 'ring']), kind = pick(Object.keys(WEAPONS))) {
  const s = 1.24 ** (floor - 1) * (1 + rarity * 0.16) * rand(0.93, 1.07), it = { id: ++uid, slot, rarity, plus: 0, pity: 0, lv: floor, af: [] }, tier = clamp(Math.floor(rarity * 0.75 + rand(0, 0.9)), 0, 3);
  if (slot === 'weapon') { it.kind = kind; it.atk = Math.round(WEAPONS[kind].atk * s); if (rarity) it.el = pick(Object.keys(ELEMENTS)); it.name = `${PRE[rarity]} ${it.el ? UNIQUE[kind][it.el] : NAMES.weapon[kind][0]}`; }
  else { it.name = `${PRE[rarity]} ${NAMES[slot][tier]}`; if (slot === 'helm') { it.def = Math.round(6 * s); it.hp = Math.round(12 * s); } if (slot === 'armor') { it.def = Math.round(12 * s); it.hp = Math.round(18 * s); } if (slot === 'ring') { it.atk = Math.round(3.5 * s); it.hp = Math.round(8 * s); } }
  const keys = Object.keys(AFFIX); for (let i = 0; i < rarity; i++) { const k = keys.splice(Math.floor(Math.random() * keys.length), 1)[0], a = AFFIX[k], flat = k === 'hp' || k === 'dr' ? 1.18 ** (floor - 1) : 1; it.af.push([k, +(rand(a[2], a[3]) * flat).toFixed(k === 'leech' ? 1 : 0)]); }
  return it;
}
export const rollRarity = (floor, luck = 0) => { const r = Math.random() * 100 - luck * 12 - Math.min(10, floor * 1.2); return r < 1.5 ? 4 : r < 9 ? 3 : r < 27 ? 2 : r < 60 ? 1 : 0; };
export const plusMult = (n) => 1 + 0.09 * n + 0.006 * n * n;
export const baseStats = (it) => { const m = plusMult(it.plus); return { atk: Math.round((it.atk ?? 0) * m), def: Math.round((it.def ?? 0) * m), hp: Math.round((it.hp ?? 0) * m) }; };
export const power = (it) => { if (!it) return 0; const b = baseStats(it); return Math.round(b.atk * 3 + b.def * 2 + b.hp * 0.6 + it.af.reduce((s, [k, v]) => s + v * { crit: 2, cdmg: 0.5, aspd: 2, leech: 6, hp: 0.6, dr: 2, cdr: 1.2, gold: 0.2 }[k], 0)); };

// 강화: +3까지 확정, 이후 확률 하락. 실패하면 다음 확률이 오르고, +8 이상에서 실패하면 1단계 하락
const RATE = [100, 100, 100, 85, 72, 60, 50, 42, 35, 29, 24, 20, 16, 13, 10];
export const enhanceInfo = (it) => ({ rate: Math.min(100, (RATE[it.plus] ?? 0) + it.pity * 5), gold: Math.round(35 * 1.38 ** it.plus * (1 + it.lv * 0.25) * (1 + it.rarity * 0.15)), stone: 1 + Math.floor(it.plus / 3) + (it.rarity > 2 ? 1 : 0), drop: it.plus >= 8 });
export function enhance(it, wallet, roll = Math.random() * 100) {
  if (it.plus >= MAX_PLUS) return 'max'; const c = enhanceInfo(it); if (wallet.gold < c.gold || wallet.stones < c.stone) return 'poor';
  wallet.gold -= c.gold; wallet.stones -= c.stone;
  if (roll < c.rate) { it.plus++; it.pity = 0; return 'ok'; } it.pity++; if (c.drop) { it.plus--; return 'drop'; } return 'fail';
}
export const salvage = (it) => ({ stones: 1 + it.rarity + Math.floor(it.plus / 2), gold: Math.round(8 * (1 + it.rarity) * (1 + it.lv * 0.3)) });
export const INV_MAX = 100;
export const boxCost = (floor) => Math.round(90 * 1.28 ** (floor - 1)); // 무기 상자: 고급 이상 속성 무기 하나
export const openBox = (floor) => makeItem(floor, Math.max(1, rollRarity(floor, 1)), 'weapon');
