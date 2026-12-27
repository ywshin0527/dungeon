// 이야기: 게임 안의 3D 장면으로 보여 주는 컷신과 길동무 '루'
import * as THREE from 'three';
import { G } from './materials.js';
import { audio } from './audio.js';
import { clip } from './rig.js';
import { clamp, damp, lerp, smooth } from './util.js';
import { isOut, outNo, regionOf, REGIONS } from './journey.js';

const S = Math.sin, C = Math.cos, $ = (i) => document.getElementById(i);
// 기사 둘레를 도는 카메라. a: 정면 기준 각도, d: 거리, h: 높이, l: 바라보는 높이 (각각 [처음, 끝])
const orb = (a, d, h, l = [1.2, 1.2], fov = 46, side = 0) => (t, g) => { const p = g.p, y = p.yaw + lerp(...a, t), q = lerp(...d, t), k = lerp(...l, t), px = C(y) * side, pz = -S(y) * side; return [p.x + S(y) * q, lerp(...h, t), p.z + C(y) * q, p.x + px, k, p.z + pz, fov]; };
// 시작 지점 뒤 하늘에서 군주의 방과 먼 풍경 쪽을 보며 난다
const fly = (b, h, look = 6, off = 0, fov = 55) => (t, g) => { const s = g.d.start, e = g.d.boss, a = Math.atan2(e.wx - s.wx, e.wz - s.wz) + off, k = lerp(...b, t); return [s.wx + S(a) * k, lerp(...h, t), s.wz + C(a) * k, s.wx + S(a) * (k + 60), look, s.wz + C(a) * (k + 60), fov]; };
const wheel = (a, R, h, look = 0) => (t, g) => { const y = lerp(...a, t); return [50 + S(y) * R, h, 50 + C(y) * R, 50 - S(y) * 30, look, 50 - C(y) * 30, 55]; };
const beaconCam = (a, d, h, l) => (t, g) => { const b = g.d.beacon, y = lerp(...a, t), q = lerp(...d, t); return [b.x + S(y) * q, lerp(...h, t), b.z + C(y) * q, b.x, lerp(...l, t), b.z, 50]; };
const king = (a, d, h, l, fov = 46) => (t, g) => { const e = g.boss; if (!e) return near(t, g); const y = e.yaw + lerp(...a, t), q = lerp(...d, t); return [e.x + S(y) * q, lerp(...h, t), e.z + C(y) * q, e.x, lerp(...l, t), e.z, fov]; };
const L = '루', K = '기사', W = '재의 왕';
const near = orb([0.35, 0.5], [3, 2.8], [1.5, 1.45], [1.36, 1.36], 40, 0.42), faceL = orb([-0.55, -0.35], [2.5, 2.3], [1.4, 1.5], [1.4, 1.4], 38, -0.3), back = orb([2.7, 2.95], [3.4, 3.9], [1.9, 2.3], [1.3, 1.6], 50);

const SCRIPT = {
  intro: [
    { say: '땅 위의 봉화가 모두 꺼진 날, 한 기사가 가장 깊은 곳으로 떨어졌다.', cam: orb([1.1, 1.7], [3.6, 2.6], [2.9, 1.7], [0.2, 0.3], 42), lie: 1, lu: null, d: 5 },
    { who: L, say: '일어나. 네 가슴의 잿불은 아직 꺼지지 않았어.', cam: orb([1.9, 2.15], [3.4, 3], [1.1, 1.0], [0.25, 0.3], 44), lie: 1, lu: [0.55, 0.85, -1.2], snd: 'heal' },
    { who: K, say: '…여긴 어디지?', cam: orb([0.9, 0.5], [3.7, 3.1], [0.9, 1.4], [0.6, 1.2], 42, 0.3), rise: 1, lu: [0.75, 1.7, 0.6], d: 3.4 },
    { who: L, say: '지하 30층, 세상에서 가장 깊은 곳이야. 나는 루. 네가 지키던 마지막 불씨지.', cam: near, lu: [0.95, 1.7, 0.35] },
    { who: L, say: '위로 올라가자. 바깥에는 숲도, 산도, 바다도 있어. 꺼진 봉화를 우리가 다시 켜는 거야.', cam: orb([0.4, 0.15], [3, 3.5], [1.3, 1.1], [1.4, 1.6], 44, 0.4), lu: [0.7, 1.9, 0.5] },
    { who: K, say: '서른 층이라… 좋아, 한 층씩 가자.', cam: orb([0.25, 0.1], [2.2, 2], [1.45, 1.5], [1.5, 1.5], 38), pose: 'roar', lu: [0.7, 1.9, 0.2], snd: 'ult' },
  ],
  join: [
    { who: L, say: '드디어 찾았다! 나는 루, 네 잿불에서 떨어져 나온 불씨야.', cam: near, lu: [0.95, 1.7, 0.35], snd: 'heal' },
    { who: L, say: '너는 그동안 내려가고 있던 게 아니야. 이제부터 우리는 위로, 바깥세상으로 올라갈 거야.', cam: faceL, lu: [-0.9, 1.75, 0.5] },
    { who: K, say: '바깥이라. 마지막으로 하늘을 본 게 언제였더라.', cam: back, lu: [0.7, 1.9, 0] },
  ],
  6: [{ who: L, say: '지하 25층이야. 벽 너머로 물 흐르는 소리가 들려. 저 물도 바다로 가겠지?', cam: near, lu: [0.95, 1.7, 0.35] }, { who: K, say: '바다를 본 적이 있나?', cam: faceL, lu: [-0.9, 1.7, 0.4] }, { who: L, say: '아니. 그래서 꼭 보고 싶어.', cam: back, lu: [0.6, 1.9, -0.2] }],
  11: [{ who: L, say: '지하 20층. 군주들이 전보다 사나워졌어. 누군가 우리가 올라오는 걸 알고 있나 봐.', cam: back, lu: [0.65, 1.8, 0.3] }, { who: K, say: '봉화를 끈 자들이겠지. 그럼 제대로 가고 있는 거다.', cam: near, lu: [0.95, 1.7, 0.35] }],
  16: [{ who: L, say: '딱 절반이야! 공기가 조금 따뜻해졌어. 느껴져?', cam: faceL, lu: [-0.9, 1.8, 0.5] }, { who: K, say: '네가 커진 거다, 루. 처음엔 손톱만 했는데.', cam: near, lu: [0.95, 1.7, 0.5] }],
  21: [{ who: L, say: '지하 10층. 이 벽에 그림이 있어. 봉화 앞에서 춤추는 사람들이야.', cam: back, lu: [0.8, 2.1, 0.8] }, { who: K, say: '기억난다. 나는 저 불을 지키던 사람이었어.', cam: near, lu: [0.95, 1.7, 0.5] }],
  26: [{ who: L, say: '바람이야! 위에서 바람이 내려와!', cam: orb([0.5, 0.2], [3, 2.6], [1, 1.2], [1.5, 1.9], 44), lu: [0.5, 2.2, 0.3] }, { who: K, say: '다섯 층 남았다.', cam: faceL, lu: [-0.9, 1.8, 0.4] }],
  30: [{ who: L, say: '지하 1층. 저 군주만 넘으면 바깥이야.', cam: back, lu: [0.6, 1.8, 0.3] }, { who: K, say: '서른 층을 올라왔다. 이제 와서 멈출 순 없지.', cam: orb([0.3, 0.1], [2.4, 2.1], [1.4, 1.5], [1.5, 1.5], 38), pose: 'roar', lu: [0.7, 1.9, 0.3], snd: 'ult' }],
  out: [
    { say: '서른 번째 문이 열렸다.', cam: orb([3.1, 3.1], [1.5, 2.6], [1.8, 1.9], [1.7, 1.8], 50), white: 1, walk: 1.2, lu: [0.6, 1.8, 0.4], d: 4, snd: 'legend' },
    { who: K, say: '…하늘이다.', cam: orb([0.35, 0.1], [2, 1.8], [1.35, 1.4], [1.55, 1.62], 38), lu: [0.55, 1.8, 0.3], d: 3.4 },
    { who: L, say: '저게 전부 바깥이야? 끝이 안 보여!', cam: fly([-6, 14], [5, 17], 12), d: 5.5 },
    { say: '은빛 숲. 봉화가 꺼진 뒤 길을 잃은 짐승들이 떠도는 곳.', cam: wheel([0.4, 1.3], 58, 26, 4), d: 5.5 },
    { who: L, say: '꺼진 봉화는 모두 여섯 개야. 전부 켜면 세상에 다시 불이 돌아와. 숲 끝에 첫 번째가 있어!', cam: near, lu: [0.95, 1.7, 0.35] },
  ],
  mountain: [{ say: '바람 산맥. 구름도 이 봉우리에서 쉬어 간다.', cam: wheel([2.2, 3.2], 60, 30, 8), d: 6 }, { who: L, say: '저 성 좀 봐! 산꼭대기에 어떻게 지었을까?', cam: fly([-8, 10], [7, 16], 26), d: 5 }, { who: K, say: '돌을 하나씩 짊어지고 올랐겠지. 우리처럼.', cam: near, lu: [0.95, 1.75, 0.5] }],
  sea: [{ say: '푸른 바다. 모래섬 사이로 길이 이어진다.', cam: wheel([4.4, 5.4], 62, 20, 0), d: 6 }, { who: L, say: '바다다… 정말로 바다야. 지하 25층에서 들은 그 물이 여기까지 왔어!', cam: fly([-10, 12], [4, 11], 8), d: 6 }, { who: K, say: '울고 있나?', cam: faceL, lu: [-0.9, 1.7, 0.5], d: 2.8 }, { who: L, say: '불씨는 안 울어! 등대에 불이나 켜러 가자.', cam: near, lu: [0.95, 1.9, 0.5] }],
  desert: [{ say: '붉은 사막. 해가 질 때마다 모래가 불처럼 타오른다.', cam: wheel([1.2, 2.2], 62, 20, 4), d: 6 }, { who: L, say: '여기는 온통 내 색깔이네. 마음에 들어.', cam: fly([-8, 10], [6, 13], 12), d: 5 }, { who: K, say: '물은 아껴 마셔라. 아, 너는 불이지.', cam: near, lu: [0.95, 1.8, 0.5] }],
  snow: [{ say: '별빛 설원. 밤이 가장 긴 땅에 초록빛 하늘이 흐른다.', cam: wheel([3.4, 4.4], 60, 22, 14), d: 6 }, { who: L, say: '추워… 나 꺼지는 거 아니지?', cam: faceL, lu: [-0.4, 1.5, 0.35] }, { who: K, say: '망토 안으로 들어와. 꺼지게 두지 않아.', cam: near, lu: [0.25, 1.5, 0.3] }],
  sky: [{ say: '구름 위 섬. 더 오를 곳이 없어 보이는 곳에도 길은 있었다.', cam: wheel([5.2, 6.2], 66, 30, -2), d: 6 }, { who: L, say: '아래를 봐! 우리가 켠 봉화가 전부 보여!', cam: fly([-12, 8], [12, 20], 4), d: 5.5 }, { who: L, say: '이제 여기 하나 남았어. 그런데… 마지막 봉화 앞에 누가 서 있어.', cam: near, lu: [0.95, 1.7, 0.35] }, { who: K, say: '봉화를 끈 자다. 가서 끝내자.', cam: orb([0.3, 0.1], [2.4, 2.1], [1.4, 1.5], [1.5, 1.5], 38), lu: [0.7, 1.9, 0.3] }],
  again: [{ say: '', cam: fly([-8, 10], [6, 15], 10), d: 4.6 }, { who: L, say: '', cam: near, lu: [0.95, 1.75, 0.5], d: 3.6 }],
  climb: [{ cam: orb([0.6, 1.5], [3.4, 3.2], [1.2, 0.7], [1.2, 3.6], 52), climb: 1, d: 2.5, snd: 'ult', lu: [0.6, 2, 0] }],
  leave: [{ cam: orb([2.9, 3.1], [2.6, 6.5], [1.6, 2.6], [1.4, 1.6], 50), walk: 1.7, d: 2.6, lu: [0.6, 1.9, 0.3] }],
  beacon: [{ cam: beaconCam([0.5, 0.35], [11, 9], [1.6, 2.4], [4.5, 6.2]), d: 2.2, keep: 1 }, { who: L, say: '불이 붙었다! 멀리서도 보일 거야.', cam: beaconCam([0.35, 0.05], [9, 15], [2.4, 8], [6.6, 7]), light: 1, d: 4.2, keep: 1 }],
};
// 마지막 장: 재의 왕과 여섯 번째 봉화
Object.assign(SCRIPT, {
  king: [
    { say: '마지막 봉화 앞에, 모든 불을 삼킨 왕이 서 있었다.', cam: king([0.5, 0.25], [6.5, 5.2], [1.2, 1.6], [2.2, 2.6]), boss: 1, d: 4.6 },
    { who: W, say: '불은 언젠가 꺼진다. 그래서 내가 먼저 껐다. 아무도 헛되이 기다리지 않도록.', cam: king([-0.35, -0.15], [4.2, 3.6], [2.6, 2.9], [3, 3.1], 42), boss: 1, d: 6.4 },
    { who: K, say: '나는 서른 층 아래 어둠 속에서도 기다렸다. 헛되지 않았어.', cam: near, lu: [0.95, 1.7, 0.35] },
    { who: L, say: '우리가 켠 봉화가 전부 보고 있어. 가자!', cam: orb([0.25, 0.1], [2.4, 2.1], [1.45, 1.5], [1.5, 1.5], 38), pose: 'roar', lu: [0.6, 1.9, 0.3], snd: 'ult' },
  ],
  finale: [
    { say: '재의 왕이 무너지자, 그가 삼켰던 불씨들이 하늘로 풀려났다.', cam: wheel([0.6, 1.3], 46, 22, 6), embers: 1, d: 5.4, snd: 'legend' },
    { who: L, say: '이게 마지막 봉화야. 그런데 심지가 다 타 버렸어. 보통 불로는 안 붙어.', cam: beaconCam([0.5, 0.35], [11, 9], [1.6, 2.4], [4.5, 6.2]), d: 5.4, keep: 1 },
    { who: L, say: '내가 들어갈게. 나는 원래 봉화의 불씨였으니까.', cam: faceL, lu: [-0.9, 1.75, 0.5], d: 4.6 },
    { who: K, say: '루. 그러면 너는….', cam: near, lu: [0.95, 1.7, 0.5], d: 3.4 },
    { who: L, say: '꺼지는 게 아니야. 불은 나눠도 줄지 않아. 너한테 배운 거야.', cam: orb([0.5, 0.35], [2.6, 2.3], [1.5, 1.5], [1.45, 1.5], 38, 0.4), lu: [0.7, 1.65, 0.55], d: 5 },
    { say: '작은 불씨가 봉화대 위로 날아올랐다.', cam: beaconCam([0.35, 0.05], [10, 16], [3, 8], [5.5, 7]), into: 1, lit: 2.6, d: 6.4, keep: 1 },
    { say: '그 불을 보고 사막이, 바다가, 산이, 숲이 차례로 환해졌다.', cam: fly([-14, 6], [16, 26], 6), lu: null, d: 5.6 },
    { who: K, say: '…루?', cam: orb([0.4, 0.3], [2.7, 2.5], [1.4, 1.4], [1.45, 1.45], 38), lu: null, d: 3.4 },
    { who: L, say: '여기 있어! 봐, 하나도 안 줄었지?', cam: near, lu: [0.8, 1.7, 0.5], snd: 'heal', d: 4 },
    { who: K, say: '그래. 이제 집에 가자.', cam: faceL, lu: [-0.8, 1.75, 0.45], d: 3.6 },
    { who: L, say: '집이 어딘데?', cam: near, lu: [0.9, 1.75, 0.5], d: 2.8 },
    { who: K, say: '불이 켜진 곳이면, 어디든.', cam: back, lu: [0.6, 1.9, 0.3], d: 4.4 },
  ],
});
const AGAIN = ['꺼진 봉화가 또 보여. 이번에도 우리가 켜자.', '전에 왔던 곳과 닮았는데, 하늘 색이 달라.', '길은 끝이 없네. 그래서 좋아.', '저 봉화가 켜지면 또 누군가 길을 찾겠지.'];

// 이 층에 도착했을 때 보여 줄 장면
export function arrival(save, f) {
  const s = (save.seen ??= {}), once = (k, v) => (s[k] ? null : ((s[k] = 1), v)); if (!s.intro) { s.intro = 1; if (!isOut(f)) return f === 1 ? 'intro' : 'join'; }
  if (!isOut(f)) return SCRIPT[f] ? once('f' + f, String(f)) : null; const r = regionOf(f).id; if (r === 'forest' && outNo(f) === 1) return once('r_forest', 'out'); return once('r_' + r, SCRIPT[r] ? r : null) ?? once('z' + f, 'again');
}

export class Story {
  constructor(game) {
    this.g = game; this.on = false; this.t = 0; this.v = new THREE.Vector3(0, 1.8, 0);
    this.lu = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: G.uTime, uGrunge: G.uGrunge, a: { value: 1 } }, vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.); m.xy+=position.xy*.62; gl_Position=projectionMatrix*m; }',
      fragmentShader: 'varying vec2 v; uniform float uTime,a; uniform sampler2D uGrunge; void main(){ vec2 q=v; q.y+=.12; float n=texture2D(uGrunge,vec2(q.x*.3,q.y*.25-uTime*.35)).r-.5; q.x+=n*.35*smoothstep(-.1,.8,q.y); q.y*=q.y>0.?.62:1.25; float r=length(q); float core=smoothstep(.27,.16,r),gl=pow(max(0.,1.-length(v)),3.); vec2 e=vec2(abs(v.x)-.075,v.y+.13); float bl=step(.04,fract(uTime*.23)); float eye=smoothstep(.035,.022,length(e*vec2(1.,bl>.5?.62:4.)))*core; vec3 c=mix(vec3(1.6,.42,.08),vec3(2.2,1.7,.75),smoothstep(.24,.06,r)); gl_FragColor=vec4((c*core*(1.-eye)+vec3(1.,.45,.14)*gl*.75)*a,1.); }' }));
    this.lu.frustumCulled = false; this.lu.renderOrder = 4; game.scene.add(this.lu); $('cs').addEventListener('pointerdown', (e) => { e.preventDefault(); e.target.id === 'cs-x' ? this.skip() : this.next(); });
  }
  play(id) {
    let l = SCRIPT[id]; if (!l) return Promise.resolve(); const g = this.g; if (id === 'again') { const n = outNo(g.floor); l = l.map((s, i) => ({ ...s, say: i ? AGAIN[n % AGAIN.length] : `지상 ${n}구역, ${regionOf(g.floor).name}.` })); }
    if (id === 'finale') { for (const e of g.enemies) if (e.hp <= 0) g.removeEnemy(e); g.enemies = g.enemies.filter((e) => e.hp > 0); } this.list = l; this.i = -1; this.on = true; this.id = id; this.y0 = g.p.yaw; this.pos = [g.p.x, g.p.z]; g.p.vx = g.p.vz = 0; g.p.rig.stop(); $('cs').hidden = false; $('cs').classList.toggle('quiet', !l.some((s) => s.say)); this.next(); return new Promise((r) => (this.done = r));
  }
  next() { if (!this.on) return; const s = this.list[++this.i]; if (!s) { this.end(); return; } this.t = 0; this.s = s; const txt = s.say ?? ''; this.d = s.d ?? Math.max(3, 1.6 + txt.length * 0.085); $('cs-w').textContent = s.who ?? ''; $('cs-w').className = s.who === L ? 'lu' : ''; $('cs-t').textContent = ''; $('cs').classList.toggle('nar', !s.who); this.n = 0; if (s.snd) audio.play(s.snd); if (s.pose) this.g.p.rig.play(clip(s.pose, 0.5, 0.25, 1.4)); if (s.light) this.g.lightBeacon(); if (s.boss && this.g.boss) { const e = this.g.boss; e.yaw = Math.atan2(this.g.p.x - e.x, this.g.p.z - e.z); if (e.cape) e.cape.first = true; } }
  skip() { if (!this.on) return; if (this.list.slice(this.i).some((s) => s.light || s.lit)) this.g.lightBeacon(); this.end(); }
  end() { const g = this.g, p = g.p; this.on = false; $('cs').hidden = true; $('cs-f').style.opacity = 0; p.rig.tumble(0); p.y = 0; if (!['climb', 'leave'].includes(this.id)) { [p.x, p.z] = this.pos; p.cape.first = true; } g.placePlayer(0.016); g.camera.fov = g.cam.fov = 59; g.camera.updateProjectionMatrix(); const d = this.done; this.done = null; d?.(); }
  update(dt) {
    const g = this.g, p = g.p, s = this.s, cam = g.camera; this.t += dt; const u = clamp(this.t / this.d, 0, 1), e = u * u * (3 - 2 * u) * 0.5 + u * 0.5, vf = s.walk ?? 0;
    if (vf) { p.x += S(p.yaw) * vf * dt; p.z += C(p.yaw) * vf * dt; g.collide(p, 0, 0); } p.rig.update(dt, vf, 0);
    if (s.lit && this.t > s.lit) g.lightBeacon(); if (s.boss && g.boss) { g.boss.rig.update(dt, 0, 0); g.boss.rig.root.rotation.y = g.boss.yaw; g.boss.rig.root.updateMatrixWorld(true); g.boss.cape?.update(dt, g.boss.rig, g.boss.yaw); }
    if (s.embers) for (let i = 0; i < 2; i++) { const a = Math.random() * 6.28, r = Math.random() * 16; g.fx.burst(g.d.boss.wx + S(a) * r, 0.5 + Math.random() * 3, g.d.boss.wz + C(a) * r, 2, 0xffa040, { speed: 0.6, g: -6, life: 2.6, size: 0.3 }); }
    if (s.lie) p.rig.tumble(-Math.PI / 2, 0.14); else if (s.rise) p.rig.tumble(-Math.PI / 2 * (1 - smooth(this.t / 2.2)), 0.14 + 0.41 * smooth(this.t / 2.2)); else p.rig.tumble(0);
    if (s.climb) { p.y = Math.max(0, this.t - 0.5) ** 2 * 1.15; g.fx.burst(p.x, 0.1, p.z, 3, g.d.theme.accent, { sp: 14, speed: 0.5, g: -7, life: 1.2, size: 0.12 }); if (this.i === 0 && !this.n++) g.fx.shaft({ x: p.x, z: p.z, r: 1.5 }, g.d.theme.accent, 3); }
    p.rig.mesh.visible = p.cape.mesh.visible = p.wep.visible = true; if (p.wep2) p.wep2.visible = true;
    const c = s.cam(e, g), w = this.w = (this.w ?? 0) + dt; let [x, y, z] = c; if (!isOut(g.floor)) { // 벽과 기둥 뒤로 들어가지 않게 당긴다
      let k = 1; for (let t = 0.15; t <= 1; t += 0.05) { const X = p.x + (x - p.x) * t, Z = p.z + (z - p.z) * t; if (g.d.solid(Math.floor(X / 2), Math.floor(Z / 2)) || g.d.colliders.some((o) => o.tall && Math.hypot(X - o.x, Z - o.z) < o.r + 0.25)) { k = Math.max(0.3, t - 0.1); break; } } x = p.x + (x - p.x) * k; z = p.z + (z - p.z) * k; y = Math.min(y, 5.6); } else if (!s.keep) y = Math.max(y, (g.d.hAt?.(x, z) ?? 0) + 0.5);
    cam.position.set(x + S(w * 0.9) * 0.012, y + S(w * 1.3) * 0.012, z); cam.lookAt(c[3], c[4], c[5]); const f = c[6] * (cam.aspect < 1 ? 1.35 : 1); if (cam.fov !== f) { cam.fov = f; cam.updateProjectionMatrix(); }
    $('cs-f').style.opacity = s.white ? clamp(1 - this.t / 2.2, 0, 1) : 0; const tx = s.say ?? '', n = Math.min(tx.length, Math.floor(this.t * 26)); if (!s.climb && n !== this.n) { this.n = n; $('cs-t').textContent = tx.slice(0, n); }
    if (this.t >= this.d) this.next();
  }
  // 루는 늘 기사 곁을 떠다닌다
  follow(dt) {
    const p = this.g.p, s = this.on ? this.s : null, o = s && 'lu' in s ? s.lu : [0.72, 1.85, -0.25], t = this.g.time; this.lu.visible = !!o && !p.dead; if (!o) { this.v.set(p.x + 1.5, 3.2, p.z); return; }
    if (s?.into) { const b = this.g.d.beacon, v = this.v, k = smooth(this.t / 2.5); v.set(lerp(p.x, b.x, k), lerp(1.8, b.y + 1.2, k) + S(k * 3.1) * 2.5, lerp(p.z, b.z, k)); this.lu.position.copy(v); this.lu.visible = this.t < 2.6; this.g.fx.burst(v.x, v.y, v.z, this.t < 2.6 ? 2 : 0, 0xff8a30, { speed: 0.4, g: -0.6, life: 1, size: 0.12 }); return; }
    const a = p.yaw, tx = p.x + C(a) * o[0] + S(a) * o[2] + S(t * 1.3) * 0.07, ty = (p.y ?? 0) + o[1] + S(t * 2.1) * 0.06, tz = p.z - S(a) * o[0] + C(a) * o[2] + C(t * 1.1) * 0.07, v = this.v; if (Math.hypot(v.x - tx, v.z - tz) > 7) v.set(tx, ty, tz); const k = s ? 5 : 7; v.x = damp(v.x, tx, k, dt); v.y = damp(v.y, ty, 5, dt); v.z = damp(v.z, tz, k, dt); this.lu.position.copy(v); if (Math.random() < dt * 9) this.g.fx.burst(v.x, v.y, v.z, 1, 0xff8a30, { speed: 0.25, g: -0.6, life: 0.8, size: 0.05 });
  }
}
export { SCRIPT, REGIONS };
