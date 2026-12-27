// 음원 파일 없이 WebAudio로 합성하는 효과음과 배경음
let ac, master, noise, music, verb;
export const audio = {
  vol: 0.7,
  init() {
    if (ac) { ac.resume(); return; } try { ac = new AudioContext(); } catch { return; }
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 6; lim.connect(ac.destination); master = ac.createGain(); master.gain.value = this.vol; master.connect(lim);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = ac.createBuffer(2, ac.sampleRate * 2.2, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / q.length) ** 3.2; } verb = ac.createConvolver(); verb.buffer = ir; const vg = ac.createGain(); vg.gain.value = 0.32; verb.connect(vg); vg.connect(master); this.ambient();
  },
  setVol(v) { this.vol = v; if (master) master.gain.value = v; },
  n(dur, f0, f1, g, type = 'bandpass', q = 1, at = 0) { if (!ac) return; const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), a = ac.createGain(); s.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(g, t + dur * 0.12); a.gain.exponentialRampToValueAtTime(0.0005, t + dur); s.connect(f); f.connect(a); a.connect(master); a.connect(verb); s.start(t, Math.random()); s.stop(t + dur + 0.05); },
  o(dur, f0, f1, g, type = 'sine', at = 0) { if (!ac) return; const t = ac.currentTime + at, s = ac.createOscillator(), a = ac.createGain(); s.type = type; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0005, t + dur); s.connect(a); a.connect(master); a.connect(verb); s.start(t); s.stop(t + dur + 0.05); },
  play(k) {
    if (!ac) return; const r = 0.92 + Math.random() * 0.16;
    ({
      swing: () => this.n(0.2, 600 * r, 2600 * r, 0.22, 'bandpass', 1.4), heavy: () => this.n(0.34, 300, 1500, 0.4, 'bandpass', 1),
      hit: () => { this.n(0.1, 3200 * r, 700, 0.5, 'bandpass', 0.8); this.o(0.13, 170 * r, 60, 0.5, 'triangle'); this.o(0.22, 2300 * r, 1900, 0.05, 'square'); }, crit: () => { this.play('hit'); this.o(0.4, 1500, 700, 0.12, 'sawtooth'); this.o(0.25, 100, 35, 0.7); },
      hurt: () => { this.o(0.22, 210, 70, 0.5, 'sawtooth'); this.n(0.16, 900, 200, 0.5, 'lowpass'); }, step: () => this.n(0.07, 420 * r, 130, 0.13, 'lowpass'), roll: () => this.n(0.3, 900, 250, 0.25, 'lowpass'),
      boom: () => { this.o(0.7, 95, 26, 0.95); this.n(0.6, 1100, 60, 0.75, 'lowpass'); }, fire: () => { this.n(0.5, 300, 1300, 0.36, 'bandpass', 0.6); this.o(0.35, 240, 90, 0.2, 'sawtooth'); }, bow: () => { this.o(0.12, 330, 110, 0.3, 'triangle'); this.n(0.14, 3200, 1200, 0.15); },
      block: () => { this.o(0.35, 1750 * r, 1500, 0.12, 'square'); this.o(0.5, 2620 * r, 2400, 0.07, 'triangle'); this.n(0.08, 4200, 1500, 0.35, 'bandpass', 1.2); }, ult: () => { this.o(1.3, 60, 210, 0.5, 'sawtooth'); this.n(1.1, 200, 4200, 0.4, 'bandpass', 0.7); [196, 294, 392, 587].forEach((f, i) => this.o(1.2, f, f * 1.01, 0.12, 'sawtooth', i * 0.05)); },
      die: () => { this.n(0.6, 700, 120, 0.34, 'lowpass'); this.o(0.5, 150, 48, 0.26, 'sawtooth'); }, gold: () => { this.o(0.13, 1900 * r, 2100, 0.07, 'sine'); this.o(0.18, 2700 * r, 2800, 0.05, 'sine', 0.05); }, loot: () => [523, 784, 1046].forEach((f, i) => this.o(0.5, f, f, 0.12, 'triangle', i * 0.08)), legend: () => [392, 523, 659, 784, 1046, 1318].forEach((f, i) => this.o(0.9, f, f, 0.13, 'triangle', i * 0.09)),
      ok: () => { this.o(0.5, 2300, 2100, 0.14, 'square'); [659, 880, 1318].forEach((f, i) => this.o(0.6, f, f, 0.14, 'triangle', 0.08 + i * 0.09)); }, fail: () => { this.n(0.35, 2400, 200, 0.4); this.o(0.5, 190, 70, 0.3, 'sawtooth'); }, heal: () => [440, 554, 659].forEach((f, i) => this.o(0.6, f, f * 1.01, 0.1, 'sine', i * 0.07)), ui: () => this.o(0.06, 720, 640, 0.07, 'triangle'),
      level: () => [392, 494, 587, 784].forEach((f, i) => this.o(0.8, f, f, 0.15, 'triangle', i * 0.11)), roar: () => { this.o(1.5, 88, 40, 0.65, 'sawtooth'); this.o(1.4, 131, 52, 0.35, 'square'); this.n(1.3, 700, 150, 0.6, 'lowpass'); }, warn: () => this.o(0.22, 930, 1250, 0.09, 'triangle'), dodge: () => { this.o(0.5, 1300, 500, 0.13, 'sine'); this.n(0.4, 5200, 900, 0.14); }, gate: () => { this.n(0.9, 260, 70, 0.7, 'lowpass'); this.o(0.6, 68, 34, 0.5, 'square'); },
    })[k]?.();
  },
  // 장소에 맞는 화음과 바람, 파도 소리
  S: [[220, 261.6, 329.6], [174.6, 220, 261.6], [146.8, 220, 293.7], [164.8, 207.7, 246.9]], at: null,
  place(r) {
    this.at = r; const M = { forest: [[261.6, 329.6, 392], [220, 329.6, 440], [349.2, 440, 523.3], [392, 493.9, 587.3]], mountain: [[293.7, 440, 587.3], [246.9, 370, 493.9], [392, 493.9, 587.3], [440, 554.4, 659.3]], sea: [[349.2, 440, 659.3], [293.7, 440, 523.3], [233.1, 349.2, 440], [261.6, 392, 493.9]], desert: [[220, 277.2, 329.6], [233.1, 293.7, 349.2], [220, 329.6, 415.3], [196, 293.7, 349.2]], snow: [[329.6, 493.9, 740], [277.2, 415.3, 659.3], [440, 554.4, 830.6], [370, 493.9, 740]], sky: [[392, 493.9, 740], [329.6, 493.9, 587.3], [523.3, 659.3, 784], [587.3, 740, 880]] };
    this.S = r ? M[r.id] : [[220, 261.6, 329.6], [174.6, 220, 261.6], [146.8, 220, 293.7], [164.8, 207.7, 246.9]]; if (!ac) return; const t = ac.currentTime, [f, g] = r?.wind ?? [200, 0]; this.wf.frequency.setTargetAtTime(f, t, 1); this.wg.gain.setTargetAtTime(g, t, 1.5); this.lg.gain.setTargetAtTime(g * 0.6, t, 1.5); this.f.frequency.setTargetAtTime(r ? 130 : 320, t, 1);
  },
  ambient() { // 낮은 드론 + 느린 화음
    music = ac.createGain(); music.gain.value = 0.17; music.connect(master); music.connect(verb); const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 320; f.connect(music); this.f = f;
    for (const [q, g] of [[55, 0.5], [55.3, 0.4], [82.4, 0.2]]) { const o = ac.createOscillator(), a = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = q; a.gain.value = g * 0.5; o.connect(a); a.connect(f); o.start(); }
    const wn = ac.createBufferSource(), wf = ac.createBiquadFilter(), wg = ac.createGain(), lf = ac.createOscillator(), lg = ac.createGain(); wn.buffer = noise; wn.loop = true; wf.type = 'lowpass'; wg.gain.value = 0; lg.gain.value = 0; lf.frequency.value = 0.11; lf.connect(lg); lg.connect(wg.gain); wn.connect(wf); wf.connect(wg); wg.connect(master); wn.start(); lf.start(); Object.assign(this, { wf, wg, lg }); this.place(this.at); let i = 0; this.boss = false; let beat = 0;
    setInterval(() => { if (ac.state !== 'running' || document.hidden) return; if (this.boss) { const b = beat++ % 8; this.o(0.3, b % 4 === 0 ? 70 : 52, 34, b % 2 ? 0.16 : 0.42); if (b % 4 === 2) this.n(0.16, 1400, 300, 0.16); if (b === 0) this.o(2.1, this.S[i % 4][0] / 2, this.S[i++ % 4][0] / 2, 0.11, 'sawtooth'); } else if (beat++ % (this.at ? 14 : 18) === 0) { this.S[i++ % 4].forEach((q, k) => { const t = ac.currentTime + k * 0.35, o = ac.createOscillator(), a = ac.createGain(); o.type = 'sine'; o.frequency.value = q; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(0.13, t + 1.8); a.gain.linearRampToValueAtTime(0, t + 5.5); o.connect(a); a.connect(music); o.start(t); o.stop(t + 5.6); }); } }, 330);
  },
};
