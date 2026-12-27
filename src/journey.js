// 여정: 지하 30층에서 시작해 한 층씩 올라가고, 31번째부터 지상 여섯 지역을 지난다. 여섯 번째 봉화에서 이야기가 끝나고, 그 뒤로는 자유 여행이다
export const DEPTH = 30;
// sky/hor 하늘 위와 지평선, sun 햇빛 색과 세기, dir 해의 방향, hemi 하늘빛/땅빛/세기
export const REGIONS = [
  { id: 'forest', name: '은빛 숲', time: 0, accent: 0x9fdc6a, torch: 0xff9a4a, fogD: 0.0042, wind: [420, 0.05], ground: 0x4d6a26, ground2: 0x6d7a30, path: 0x7a6242, cliff: 0x6b675c, high: 0x3f5f24, foes: 'gob,gobbom,hound,bat,slime,spider,shaman,worm,berserk,bloat', elite: 'treant,mino' },
  { id: 'mountain', name: '바람 산맥', time: 0, accent: 0x9cc4ff, torch: 0xffa050, fogD: 0.0052, wind: [700, 0.09], ground: 0x6b7340, ground2: 0x7d7a58, path: 0x75674f, cliff: 0x6a645e, high: 0xe8eef4, foes: 'hound,bat,gob,archer,guard,berserk,eye,shaman,skel', elite: 'garg,golem,mino' },
  { id: 'sea', name: '푸른 바다', time: 0, accent: 0x5fe0e0, torch: 0xffa95a, fogD: 0.0036, wind: [380, 0.13], ground: 0xc2a066, ground2: 0xcfae74, path: 0xb39058, cliff: 0x8d8578, high: 0x5c7d34, foes: 'slime,scorp,bat,eye,wraith,archer,assassin,worm,bloat', elite: 'golem,knight,garg' },
  { id: 'desert', name: '붉은 사막', time: 1, accent: 0xffb45a, torch: 0xff8a3a, fogD: 0.0048, wind: [520, 0.08], ground: 0xc98a4a, ground2: 0xd89c58, path: 0xb87c44, cliff: 0xa0623a, high: 0xdca468, foes: 'scorp,worm,skel,assassin,imp,berserk,mage,hound,ghoul', elite: 'golem,mino,knight' },
  { id: 'snow', name: '별빛 설원', time: 2, accent: 0x8fd8ff, torch: 0xffb060, fogD: 0.0055, wind: [900, 0.1], ground: 0xb4c4d8, ground2: 0xc6d4e4, path: 0x93a4b8, cliff: 0x6f7c8c, high: 0xf4f8fc, foes: 'hound,wraith,skel,guard,archer,eye,bat,cultist', elite: 'frost,garg,knight' },
  { id: 'sky', name: '구름 위 섬', time: 0, accent: 0xffe2a0, torch: 0xffc060, fogD: 0.0038, wind: [600, 0.07], ground: 0x6f8f3e, ground2: 0x8aa24c, path: 0x94855f, cliff: 0x7a6d5c, high: 0x7a9444, foes: 'eye,imp,bat,mage,cultist,wraith,assassin,guard', elite: 'garg,golem,knight' },
];
const TIMES = [
  { sky: 0x2f66ae, hor: 0xa3bfd8, sun: 0xffecc8, si: 2.75, dir: [9, 15, 6], hemi: [0x9cc4ff, 0x5c5638, 0.95], stars: 0, cloud: 0.55, env: 0.85, lamp: 0.6 },
  { sky: 0x4a5a94, hor: 0xf0a878, sun: 0xffb070, si: 2.9, dir: [15, 9, 4], hemi: [0xb090c0, 0x6a4430, 0.9], stars: 0.12, cloud: 0.6, env: 0.6, lamp: 1.5 },
  { sky: 0x0b1638, hor: 0x35507e, sun: 0x9fbcf4, si: 1.35, dir: [-8, 15, 7], hemi: [0x6f8fd0, 0x2c3850, 0.75], stars: 1, cloud: 0.35, env: 0.4, lamp: 4 },
];
export const outNo = (f) => f - DEPTH; // 1부터
export const isOut = (f) => f > DEPTH;
export const regionOf = (f) => REGIONS[(outNo(f) - 1) % REGIONS.length];
export const lapOf = (f) => Math.floor((outNo(f) - 1) / REGIONS.length);
// 이야기의 끝: 지상 여섯 번째 봉화. 엔딩을 보기 전까지는 6구역부터 만나는 군주가 재의 왕이다
export const LAST = 6;
export const isFinal = (save, f) => outNo(f) >= LAST && !save.seen?.end;
export const label = (f) => (isOut(f) ? `지상 ${outNo(f)}구역` : `지하 ${DEPTH + 1 - f}층`);
export const outTheme = (f) => { const r = regionOf(f), t = TIMES[(r.time + lapOf(f)) % 3]; return { ...r, ...t, out: true, fog: t.hor, banner: 0x7a1012, sunC: t.sun }; };
// 몬스터 체력: 10단계까지는 가파르게, 그 뒤로는 장비 성장(1.24배)과 비슷하게 오른다
export const hpGrow = (f) => 1.33 ** Math.min(f - 1, 9) * 1.25 ** Math.max(0, f - 10);
