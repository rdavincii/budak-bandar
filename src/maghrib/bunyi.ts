/** All sound is made on the spot: nothing to download, nothing to license. */
type Cue = 'tapak' | 'lompat' | 'darat' | 'zass' | 'pap' | 'prang' | 'pop' | 'duit' | 'ting' | 'hon' | 'ayam' | 'eh' | 'jerit' | 'tik' | 'ketuk' | 'sepak' | 'gol' | 'bisik' | 'menang' | 'kalah' | 'kain' | 'klik' | 'petik' | 'naik';
export class Bunyi {
  private ac: AudioContext | null = null;
  private out!: GainNode;
  private fx!: GainNode;
  private mus!: GainNode;
  private hiss!: AudioBuffer;
  private night!: GainNode;
  private next = 0;
  private step = 0;
  /** 0 strolling, 1 being looked for, 2 Mak is behind you. */
  heat = 0;
  playing = false;
  mute = false;
  wake() {
    if (this.ac) { if (this.ac.state === 'suspended' && !document.hidden) void this.ac.resume(); return; }
    const AC = window.AudioContext ?? (window as never as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ac = (this.ac = new AC()), c = ac.createDynamicsCompressor(), G = (v: number, to: AudioNode) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; };
    c.connect(ac.destination);
    this.out = G(this.mute ? 0 : 0.8, c);
    this.fx = G(1, this.out);
    this.mus = G(0.3, this.out);
    this.hiss = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = this.hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Crickets, louder as the light goes
    this.night = G(0, this.out);
    for (const [f, r, v] of [[4300, 17, 0.02], [5100, 23, 0.013], [3700, 11, 0.012]]) { const o = ac.createOscillator(), a = G(0, this.night), l = ac.createOscillator(), lg = G(v, a.gain as never as AudioNode), s = ac.createOscillator(), sg = G(v, a.gain as never as AudioNode); o.frequency.value = f; l.type = 'square'; l.frequency.value = r; s.frequency.value = 0.37 + r / 90; o.connect(a); l.connect(lg); s.connect(sg); o.start(); l.start(); s.start(); }
    this.next = ac.currentTime + 0.1;
    document.addEventListener('visibilitychange', () => void (document.hidden ? ac.suspend() : ac.resume()));
  }
  setMute(m: boolean) { this.mute = m; if (this.ac) this.out.gain.setTargetAtTime(m ? 0 : 0.8, this.ac.currentTime, 0.03); }
  dusk(k: number) { if (this.ac) this.night.gain.setTargetAtTime(0.15 + k * 0.85, this.ac.currentTime, 0.5); }
  private tone(a: number, b: number, dur: number, vol: number, type: OscillatorType = 'sine', at = 0, to: AudioNode = this.fx) { const ac = this.ac!, t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, b), t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(to); o.start(t); o.stop(t + dur + 0.02); }
  private puff(f: number, dur: number, vol: number, type: BiquadFilterType = 'bandpass', at = 0, to: AudioNode = this.fx, q = 1) { const ac = this.ac!, t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = this.hiss; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(Math.max(0.0001, vol), t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b).connect(g).connect(to); s.start(t, Math.random() * 1.6, dur + 0.02); }
  /** A made-up voice: wordless, but you know exactly what she means. */
  private voice(pitch: number, notes: [number, number][], vol: number) { const ac = this.ac!; let at = 0; for (const [k, d] of notes) { const t = ac.currentTime + at, o = ac.createOscillator(), f1 = ac.createBiquadFilter(), f2 = ac.createBiquadFilter(), g = ac.createGain(), vib = ac.createOscillator(), vg = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(pitch * k * 0.94, t); o.frequency.linearRampToValueAtTime(pitch * k * 1.06, t + d * 0.4); o.frequency.linearRampToValueAtTime(pitch * k * 0.9, t + d); vib.frequency.value = 7; vg.gain.value = pitch * 0.03; vib.connect(vg).connect(o.frequency); f1.type = f2.type = 'bandpass'; f1.frequency.setValueAtTime(500 + Math.random() * 500, t); f1.frequency.linearRampToValueAtTime(700 + Math.random() * 500, t + d); f1.Q.value = 5; f2.frequency.value = 2300; f2.Q.value = 6; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.setValueAtTime(vol, t + d * 0.65); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(f1).connect(g); o.connect(f2).connect(g); g.connect(this.fx); o.start(t); vib.start(t); o.stop(t + d + 0.02); vib.stop(t + d + 0.02); at += d * 0.92; } }
  play(n: Cue, k = 1) {
    if (!this.ac || this.mute || k < 0.03) return;
    const v = 0.93 + Math.random() * 0.14;
    switch (n) {
      case 'tapak': return this.puff(700 * v, 0.045, 0.09 * k), this.puff(2600 * v, 0.02, 0.05 * k, 'bandpass', 0.05);
      case 'lompat': return this.tone(260 * v, 520, 0.14, 0.12 * k, 'triangle');
      case 'darat': return this.puff(300, 0.09, 0.3 * k), this.tone(120, 70, 0.08, 0.2 * k);
      case 'zass': return this.puff(1300, 0.28, 0.4 * k, 'bandpass', 0, this.fx, 3), this.puff(2400, 0.2, 0.25 * k, 'bandpass', 0.06, this.fx, 4);
      case 'pap': return this.puff(1900, 0.06, 1 * k, 'highpass'), this.puff(700, 0.12, 0.9 * k), this.tone(300, 80, 0.13, 0.5 * k, 'square');
      case 'prang': for (let i = 0; i < 9; i++) this.tone(1800 + Math.random() * 3600, 1500, 0.22, 0.09 * k, 'triangle', Math.random() * 0.3); return this.puff(4200, 0.4, 0.6 * k, 'highpass');
      case 'pop': return this.tone(420, 1300, 0.09, 0.3 * k), this.puff(2200, 0.05, 0.3 * k);
      case 'duit': return this.tone(1320, 1320, 0.07, 0.13 * k, 'square'), this.tone(1760, 1760, 0.16, 0.13 * k, 'square', 0.07);
      case 'ting': return this.tone(1046, 1046, 0.12, 0.2 * k), this.tone(1568, 1568, 0.22, 0.2 * k, 'sine', 0.1);
      case 'hon': for (const o of [0, 0.22]) (this.tone(392, 388, 0.16, 0.2 * k, 'sawtooth', o), this.tone(494, 490, 0.16, 0.16 * k, 'sawtooth', o)); return;
      case 'ayam': for (let i = 0; i < 4; i++) this.tone(700 * v, 1250 * v, 0.07, 0.13 * k, 'sawtooth', i * 0.09 + Math.random() * 0.03); return;
      case 'eh': return this.voice(300 * v, [[1, 0.13], [1.45, 0.34]], 0.3 * k);
      case 'jerit': return this.voice(330, [[1.1, 0.16], [1.5, 0.2], [1.3, 0.5]], 0.5 * k);
      case 'tik': return this.puff(3000, 0.02, 0.2 * k, 'highpass');
      case 'ketuk': for (const o of [0, 0.13, 0.26]) (this.puff(480, 0.05, 0.7 * k, 'bandpass', o), this.tone(210, 120, 0.06, 0.4 * k, 'triangle', o)); return;
      case 'sepak': return this.tone(190, 70, 0.12, 0.6 * k, 'triangle'), this.puff(900, 0.05, 0.4 * k);
      case 'gol': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, f, 0.16, 0.16 * k, 'square', i * 0.08)); return;
      case 'bisik': for (let i = 0; i < 5; i++) this.puff(3200 + Math.random() * 1800, 0.07, 0.14 * k, 'bandpass', i * 0.085, this.fx, 2); return;
      case 'menang': [523, 659, 784, 659, 784, 1046].forEach((f, i) => (this.tone(f, f, 0.22, 0.16, 'triangle', i * 0.12), this.tone(f / 2, f / 2, 0.22, 0.12, 'triangle', i * 0.12))); return;
      case 'kalah': [392, 370, 349, 262].forEach((f, i) => this.tone(f, f * 0.97, i === 3 ? 0.7 : 0.24, 0.2, 'sawtooth', i * 0.22)); return;
      case 'kain': return this.puff(900, 0.22, 0.35 * k, 'lowpass');
      case 'klik': return this.puff(2800, 0.03, 0.6 * k, 'highpass'), this.puff(1500, 0.05, 0.4 * k, 'bandpass', 0.07);
      case 'petik': return this.puff(1700, 0.08, 0.3 * k), this.tone(500, 900, 0.09, 0.18 * k, 'triangle', 0.05);
      case 'naik': return this.tone(196, 185, 0.35, 0.22 * k, 'sawtooth'), this.tone(233, 220, 0.35, 0.18 * k, 'sawtooth', 0.02), this.puff(200, 0.3, 0.6 * k, 'lowpass');
    }
  }
  /** Hand drums and a plucked tune in a pentatonic mood. Faster and lower when you are in trouble. */
  beat() {
    if (!this.ac || !this.playing || this.ac.state !== 'running') return;
    const ac = this.ac, bpm = [104, 122, 156][this.heat], S = 60 / bpm / 4;
    if (this.next < ac.currentTime - 0.3) this.next = ac.currentTime + 0.05;
    while (this.next < ac.currentTime + 0.16) {
      const i = this.step % 16, bar = Math.floor(this.step / 16) % 8, at = this.next - ac.currentTime, h = this.heat;
      const dung = (v: number) => (this.tone(118, 74, 0.2, 0.75 * v, 'sine', at, this.mus), this.puff(260, 0.06, 0.4 * v, 'bandpass', at, this.mus)), pak = (v: number) => (this.puff(1700, 0.05, 0.85 * v, 'bandpass', at, this.mus, 1.6), this.tone(420, 300, 0.05, 0.25 * v, 'triangle', at, this.mus));
      if (h === 2) { if ([0, 3, 6, 8, 11, 14].includes(i)) dung(i % 8 ? 0.75 : 1); if ([2, 4, 7, 10, 12, 13, 15].includes(i)) pak(i % 4 ? 0.6 : 1); }
      else { if ([0, 6, 10].includes(i)) dung(i ? 0.7 : 1); if ([4, 7, 12, 14].includes(i)) pak(i % 4 ? 0.4 : 0.8); }
      const scale = h === 2 ? [220, 247, 262, 330, 349, 440, 494, 523] : [262, 294, 330, 392, 440, 523, 587, 659], T = h === 2 ? [0, -1, 3, 3, -1, 2, 1, -1, 0, -1, 5, 4, -1, 3, 2, 1] : bar % 4 === 3 ? [4, -1, 3, -1, 2, -1, 1, -1, 0, -1, -1, -1, 2, -1, 3, -1] : bar % 2 ? [3, -1, -1, 4, -1, 5, -1, 4, -1, -1, 3, -1, 2, -1, -1, -1] : [2, -1, -1, 3, -1, 4, -1, -1, 5, -1, 4, -1, 3, -1, 2, -1], n = T[i];
      if (n >= 0) { const f = scale[n]; this.tone(f, f * 0.998, 0.32, 0.26, 'triangle', at, this.mus); this.tone(f * 2, f * 2, 0.12, 0.08, 'square', at, this.mus); }
      const B = h === 2 ? [110, 110, 87, 98] : [131, 98, 110, 98];
      if (i % (h === 2 ? 2 : 8) === 0) this.tone(B[Math.floor(bar / 2) % 4], B[Math.floor(bar / 2) % 4], S * (h === 2 ? 1.6 : 5), 0.34, 'triangle', at, this.mus);
      this.next += S;
      this.step++;
    }
  }
}
