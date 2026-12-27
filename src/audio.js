// Every sound is made here from noise and a few decaying tones. No files.
const RING = {
  rock: [[1450, 0.035, 0.5], [2380, 0.025, 0.35], [310, 0.05, 0.5]], asteroid: [[620, 0.09, 0.4], [1240, 0.05, 0.25], [180, 0.1, 0.6]],
  palm: [[190, 0.07, 0.8], [430, 0.04, 0.4]], wood: [[240, 0.09, 0.8], [610, 0.05, 0.45], [980, 0.03, 0.2]], cloth: [[95, 0.07, 0.9]],
  metal: [[517, 0.55, 0.32], [1139, 0.42, 0.26], [1873, 0.3, 0.18], [2911, 0.2, 0.1]], slide: [[340, 0.12, 0.5], [760, 0.06, 0.25]],
  ice: [[2650, 0.06, 0.35], [3920, 0.045, 0.28], [1310, 0.05, 0.25]], fruit: [[150, 0.05, 0.6]], jar: [[212, 0.12, 0.7], [395, 0.08, 0.42], [655, 0.06, 0.24]],
};
const GRIT = { rock: 1, asteroid: 0.7, palm: 0.6, wood: 0.5, metal: 0.35, ice: 0.8, cloth: 0.35, slide: 0.2, fruit: 0.3, jar: 0.4 };

export class Audio {
  constructor() { this.sound = 1; this.music = 1; this.last = {}; }
  start() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    const x = (this.ctx = new C());
    this.master = x.createGain(); const comp = x.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
    this.master.connect(comp).connect(x.destination);
    this.fx = x.createGain(); this.fx.connect(this.master);
    this.mus = x.createGain(); this.mus.connect(this.master);
    const n = x.sampleRate * 2, buf = (this.noise = x.createBuffer(1, n, x.sampleRate)), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const ir = x.createBuffer(2, x.sampleRate * 2.2, x.sampleRate);
    for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2); }
    const rev = x.createConvolver(); rev.buffer = ir; const wet = x.createGain(); wet.gain.value = 0.22; this.mus.connect(rev).connect(wet).connect(this.master);
    const loop = (type, f, q) => { const s = x.createBufferSource(); s.buffer = buf; s.loop = true; const b = x.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = x.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(this.fx); s.start(0, Math.random()); return { b, g }; };
    this.wind = loop('bandpass', 380, 0.6); this.rush = loop('lowpass', 700, 0.3); this.scrape = loop('bandpass', 1700, 0.9); this.lap = loop('bandpass', 520, 0.8);
    this.level();
  }
  level() { if (this.ctx) { this.fx.gain.value = this.sound; this.mus.gain.value = this.music * 0.5; } }
  hush(on) { if (this.ctx) this.master.gain.setTargetAtTime(on ? 0 : 1, this.ctx.currentTime, 0.08); }

  hit(who, mat, strength) {
    if (!this.ctx || !this.sound) return;
    const x = this.ctx, t = x.currentTime;
    if (t - (this.last[who] || 0) < 0.06) return;
    this.last[who] = t;
    const v = Math.min(1, strength), detune = 0.94 + Math.random() * 0.12;
    const play = (key, vol) => {
      for (const [f, dec, a] of RING[key] || RING.rock) { const o = x.createOscillator(), g = x.createGain(); o.frequency.value = f * detune; g.gain.setValueAtTime(a * vol * 0.42, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dec * (2.2 + v)); o.connect(g).connect(this.fx); o.start(t); o.stop(t + dec * 3.4); }
      const s = x.createBufferSource(), b = x.createBiquadFilter(), g = x.createGain(); s.buffer = this.noise; b.type = 'bandpass'; b.frequency.value = key === 'cloth' ? 300 : 1500 + v * 1800; b.Q.value = 0.7;
      g.gain.setValueAtTime((GRIT[key] || 0.5) * vol * 0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035 + v * 0.06); s.connect(b).connect(g).connect(this.fx); s.start(t, Math.random()); s.stop(t + 0.16);
    };
    if (who === 'jar') { play('jar', v * 0.9); if (mat !== 'rock') play(mat, v * 0.35); } else play(mat, v);
  }
  splash(p) {
    if (!this.ctx) return;
    const x = this.ctx, t = x.currentTime, s = x.createBufferSource(), b = x.createBiquadFilter(), g = x.createGain();
    s.buffer = this.noise; b.type = 'lowpass'; b.frequency.setValueAtTime(3200, t); b.frequency.exponentialRampToValueAtTime(300, t + 0.9); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.75 * p + 0.02, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    s.connect(b).connect(g).connect(this.fx); s.start(t, Math.random()); s.stop(t + 1.2);
  }
  ambience({ y, speed, scrape, lake, air }) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, set = (p, v, k = 0.12) => p.setTargetAtTime(v, t, k);
    const gust = 0.75 + 0.25 * Math.sin(t * 0.55) * Math.sin(t * 0.23 + 1);
    set(this.wind.g.gain, (0.02 + Math.min(0.17, y * 0.0024)) * gust * air); set(this.wind.b.frequency, 300 + y * 3 + 130 * gust);
    set(this.rush.g.gain, Math.min(0.5, Math.max(0, speed - 7) * 0.03) * air); set(this.scrape.g.gain, Math.min(0.13, scrape * 0.03), 0.03);
    set(this.lap.g.gain, lake * (0.03 + 0.028 * Math.sin(t * 1.1) * Math.sin(t * 0.37)));
  }

  // one plucked double string
  pluck(f, t, v) {
    const x = this.ctx, sr = x.sampleRate, n = Math.floor(sr * 2.4);
    this.notes ||= {};
    const key = f.toFixed(1);
    if (!this.notes[key]) {
      const buf = x.createBuffer(1, n, sr), d = buf.getChannelData(0);
      for (const cents of [0, 5]) {
        const P = sr / (f * 2 ** (cents / 1200)), N = Math.floor(P), frac = P - N, line = new Float32Array(N + 1);
        let lp = 0; for (let i = 0; i <= N; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.42; line[i] = lp; }
        for (let i = 0, k = 0; i < n; i++) { const a = line[k], b = line[(k + 1) % (N + 1)]; d[i] += a * 0.5; line[k] = (a * (1 - frac * 0.5) + b * (0.0 + frac * 0.5)) * 0.62 * 0.9965 + b * 0.38 * 0.9965; k = (k + 1) % (N + 1); }
      }
      for (let i = 0; i < 400; i++) d[n - 1 - i] *= i / 400;
      this.notes[key] = buf;
    }
    const s = x.createBufferSource(), g = x.createGain(), b = x.createBiquadFilter(); s.buffer = this.notes[key]; b.type = 'lowpass'; b.frequency.value = 2600; g.gain.value = v; s.connect(b).connect(g).connect(this.mus); s.start(t);
  }
  // maqam bayati on D: the second degree sits a quarter tone low
  oud(which) {
    if (!this.ctx || !this.music || this.ctx.currentTime < (this.busy || 0)) return;
    const S = [0, 1.5, 3, 5, 7, 8, 10, 12], D = 146.83, P = [
      [[4, 1.2], [3, 0.5], [2, 0.5], [3, 0.5], [1, 0.9], [2, 0.4], [1, 0.4], [0, 2]],
      [[0, 0.7], [1, 0.35], [2, 0.35], [3, 1.3], [2, 0.4], [3, 0.4], [4, 0.9], [3, 0.4], [2, 0.4], [1, 0.8], [0, 2]],
      [[7, 1.1], [6, 0.4], [5, 0.4], [4, 1.2], [5, 0.35], [4, 0.35], [3, 0.5], [2, 0.5], [1, 1], [0, 2.2]],
      [[3, 0.9], [4, 0.4], [5, 0.4], [4, 0.9], [3, 0.4], [2, 0.8], [1, 0.4], [2, 0.4], [1, 0.9], [0, 2]],
    ];
    const ph = P[which ?? Math.floor(Math.random() * P.length)];
    let t = this.ctx.currentTime + 0.3;
    this.pluck(D / 2, t, 0.5);
    for (const [deg, len] of ph) { this.pluck(D * 2 ** (S[deg] / 12), t + Math.random() * 0.02, 0.6 + Math.random() * 0.2); if (len >= 0.9 && deg) this.pluck(D * 2 ** (S[deg] / 12), t + len * 0.55, 0.3); t += len * 0.62; }
    this.busy = t + 2;
  }
}
