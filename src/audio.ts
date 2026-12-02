// All sound is synthesised: taiko, shamisen-ish plucks, ink and steel. No audio files.
type Name = 'slash' | 'slash3' | 'hit' | 'kill' | 'coin' | 'stamp' | 'taiko' | 'dash' | 'wave' | 'thunder' | 'fire' | 'fizz' | 'hurt' | 'level' | 'pick' | 'ult' | 'ui' | 'gong' | 'heal' | 'shuriken' | 'block' | 'parry' | 'arrow' | 'curse' | 'blink' | 'whoosh' | 'spawn';
const SCALE = [0, 1, 5, 7, 8, 12, 13, 17, 19, 20]; // in-sen: the koto scale
export class Audio {
  ctx: AudioContext | null = null; master!: GainNode; musicGain!: GainNode; noise!: AudioBuffer; muted = false; last: Record<string, number> = {};
  intensity = 0; private beat = 0; private nextT = 0; private timer = 0; musicOn = false;
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try { this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)(); } catch { return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.8;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5;
    this.master.connect(comp); comp.connect(c.destination);
    this.musicGain = c.createGain(); this.musicGain.gain.value = 0.5; this.musicGain.connect(this.master);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.timer = window.setInterval(() => this.schedule(), 60);
  }
  toggleMute() { this.muted = !this.muted; if (this.ctx) this.master.gain.value = this.muted ? 0 : 0.8; return this.muted; }
  private env(g: GainNode, t: number, a: number, peak: number, dec: number) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  private tone(type: OscillatorType, f0: number, f1: number, t: number, a: number, peak: number, dec: number, out: AudioNode) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + a + dec);
    this.env(g, t, a, peak, dec); o.connect(g); g.connect(out); o.start(t); o.stop(t + a + dec + 0.05);
  }
  private nz(t: number, a: number, peak: number, dec: number, type: BiquadFilterType, f0: number, f1: number, q: number, out: AudioNode) {
    const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; s.loopStart = Math.random() * 0.5;
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + a + dec);
    this.env(g, t, a, peak, dec); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + a + dec + 0.05);
  }
  private pluck(freq: number, t: number, vol: number, out: AudioNode, bright = 1) {
    const c = this.ctx!, f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(freq * 9 * bright, t); f.frequency.exponentialRampToValueAtTime(freq * 1.5, t + 0.5); f.connect(out);
    this.tone('sawtooth', freq * 1.012, freq, t, 0.004, vol, 0.7, f); this.tone('triangle', freq * 2, freq * 2, t, 0.003, vol * 0.4, 0.3, f);
    this.nz(t, 0.001, vol * 0.5, 0.03, 'bandpass', freq * 6, freq * 6, 1.5, out);
  }
  private drum(t: number, vol: number, f = 95, out: AudioNode = this.master) { this.tone('sine', f * 2.2, f * 0.55, t, 0.004, vol, 0.42, out); this.tone('triangle', f * 3.1, f, t, 0.002, vol * 0.4, 0.12, out); this.nz(t, 0.002, vol * 0.5, 0.07, 'lowpass', 900, 200, 0.7, out); }
  private rim(t: number, vol: number, out: AudioNode = this.master) { this.nz(t, 0.001, vol, 0.035, 'bandpass', 2300, 1900, 5, out); this.tone('square', 820, 780, t, 0.001, vol * 0.25, 0.03, out); }

  play(n: Name, vol = 1, minGap = 0.045) {
    const c = this.ctx; if (!c || this.muted) return;
    const now = c.currentTime; if (now - (this.last[n] ?? -1) < minGap) return; this.last[n] = now;
    const t = now + 0.005, m = this.master, v = vol;
    switch (n) {
      case 'slash': this.nz(t, 0.01, 0.34 * v, 0.13, 'bandpass', 5200 + Math.random() * 1500, 900, 1.2, m); break;
      case 'slash3': this.nz(t, 0.015, 0.5 * v, 0.24, 'bandpass', 6500, 500, 0.9, m); this.tone('sine', 220, 90, t, 0.01, 0.2 * v, 0.2, m); break;
      case 'hit': this.nz(t, 0.001, 0.4 * v, 0.06, 'lowpass', 2600, 500, 0.8, m); this.tone('sine', 190, 70, t, 0.002, 0.4 * v, 0.09, m); break;
      case 'kill': this.nz(t, 0.001, 0.36 * v, 0.16, 'lowpass', 1500, 180, 1, m); this.tone('triangle', 300, 55, t, 0.002, 0.34 * v, 0.17, m); break;
      case 'coin': this.tone('sine', 2637, 2637, t, 0.002, 0.14 * v, 0.16, m); this.tone('sine', 3951, 3951, t + 0.045, 0.002, 0.11 * v, 0.2, m); break;
      case 'stamp': this.drum(t, 1.0 * v, 62); this.nz(t, 0.001, 0.6 * v, 0.1, 'bandpass', 1500, 700, 2.5, m); this.nz(t + 0.02, 0.01, 0.28 * v, 0.6, 'lowpass', 500, 80, 0.5, m); break;
      case 'taiko': this.drum(t, 0.9 * v, 78); break;
      case 'dash': this.nz(t, 0.02, 0.26 * v, 0.16, 'highpass', 1800, 6000, 0.6, m); break;
      case 'wave': this.nz(t, 0.25, 0.42 * v, 0.9, 'lowpass', 300, 2400, 0.6, m); this.nz(t + 0.3, 0.1, 0.2 * v, 0.9, 'highpass', 3500, 2500, 0.4, m); break;
      case 'thunder': this.nz(t, 0.002, 0.7 * v, 0.07, 'highpass', 2500, 900, 0.5, m); this.nz(t + 0.03, 0.01, 0.55 * v, 0.7, 'lowpass', 900, 60, 0.6, m); this.drum(t + 0.02, 0.6 * v, 55); break;
      case 'fire': this.nz(t, 0.01, 0.22 * v, 0.22, 'bandpass', 700, 2000, 1.4, m); break;
      case 'fizz': this.nz(t, 0.01, 0.2 * v, 0.3, 'highpass', 5000, 2000, 0.5, m); break;
      case 'hurt': this.tone('sawtooth', 190, 70, t, 0.004, 0.36 * v, 0.24, m); this.nz(t, 0.001, 0.4 * v, 0.1, 'lowpass', 1200, 250, 1, m); break;
      case 'level': [0, 2, 3, 5, 7].forEach((s, i) => this.pluck(293.66 * Math.pow(2, SCALE[s] / 12), t + i * 0.07, 0.22 * v, m, 1.4)); break;
      case 'pick': this.pluck(587.3, t, 0.26 * v, m, 1.5); this.pluck(880, t + 0.09, 0.22 * v, m, 1.5); this.rim(t, 0.3 * v); break;
      case 'ui': this.rim(t, 0.22 * v); break;
      case 'heal': this.pluck(440, t, 0.2 * v, m); this.pluck(659.3, t + 0.08, 0.2 * v, m); break;
      case 'shuriken': this.nz(t, 0.004, 0.12 * v, 0.07, 'bandpass', 7000, 4000, 2, m); break;
      case 'block': this.nz(t, 0.001, 0.5 * v, 0.07, 'bandpass', 1900, 1300, 3, m); this.tone('square', 310, 240, t, 0.001, 0.16 * v, 0.09, m); break;
      case 'parry': this.tone('sine', 2093, 2093, t, 0.001, 0.3 * v, 0.5, m); this.tone('sine', 3136, 3120, t, 0.001, 0.2 * v, 0.6, m); this.nz(t, 0.001, 0.5 * v, 0.05, 'highpass', 4000, 3000, 1, m); break;
      case 'arrow': this.tone('triangle', 420, 160, t, 0.002, 0.22 * v, 0.12, m); this.nz(t, 0.005, 0.2 * v, 0.14, 'highpass', 3000, 6000, 0.6, m); break;
      case 'curse': this.tone('sawtooth', 110, 70, t, 0.25, 0.14 * v, 0.8, m); this.nz(t, 0.3, 0.16 * v, 0.7, 'bandpass', 500, 1600, 3, m); break;
      case 'blink': this.nz(t, 0.01, 0.3 * v, 0.2, 'bandpass', 3200, 500, 2, m); this.tone('sine', 900, 200, t, 0.005, 0.14 * v, 0.2, m); break;
      case 'whoosh': this.nz(t, 0.08, 0.2 * v, 0.2, 'bandpass', 600, 1700, 1.2, m); break;
      case 'spawn': this.nz(t, 0.05, 0.25 * v, 0.5, 'lowpass', 220, 700, 1, m); this.tone('sine', 90, 180, t, 0.05, 0.16 * v, 0.4, m); break;
      case 'ult': this.nz(t, 0.4, 0.5 * v, 0.5, 'bandpass', 300, 7000, 2, m); this.drum(t + 0.85, 1.0 * v, 55); this.tone('sine', 1760, 1760, t + 0.85, 0.002, 0.2 * v, 1.2, m); break;
      case 'gong': this.tone('sine', 98, 96, t, 0.004, 0.5 * v, 2.6, m); this.tone('sine', 247, 245, t, 0.004, 0.2 * v, 2.0, m); this.tone('sine', 311, 309.5, t, 0.004, 0.14 * v, 1.6, m); this.nz(t, 0.002, 0.3 * v, 0.3, 'bandpass', 900, 500, 1, m); break;
    }
  }
  /** generative taiko + koto loop; `intensity` (0..1) thickens it as the page fills with enemies */
  private schedule() {
    const c = this.ctx; if (!c || !this.musicOn || this.muted) { if (c) this.nextT = c.currentTime + 0.1; return; }
    const step = 60 / 104 / 4;
    while (this.nextT < c.currentTime + 0.18) {
      const b = this.beat % 32, t = this.nextT, I = this.intensity, out = this.musicGain;
      if (b % 8 === 0) this.drum(t, 0.55, 70, out);
      if (I > 0.15 && (b % 8 === 3 || b % 8 === 6)) this.drum(t, 0.3, 110, out);
      if (I > 0.4 && b % 2 === 0) this.rim(t, 0.09 + (b % 4 === 2 ? 0.07 : 0), out);
      if (I > 0.7 && b % 16 >= 12) this.drum(t, 0.25 + (b % 16 - 12) * 0.06, 130, out);
      if (b % 4 === 0 && Math.random() < 0.75 || (I > 0.5 && Math.random() < 0.18)) {
        const deg = SCALE[Math.floor(Math.random() * (I > 0.5 ? 9 : 6))];
        this.pluck(146.83 * Math.pow(2, deg / 12) * (Math.random() < 0.3 ? 2 : 1), t, 0.11 + I * 0.05, out);
      }
      if (b === 0) this.tone('sine', 73.4, 73.4, t, 0.3, 0.13, 3.2, out);
      this.beat++; this.nextT += step;
    }
  }
}
