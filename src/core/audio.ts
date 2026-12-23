/** Every sound is synthesised, so there is nothing to download or license. */
export class Sound {
  private ac: AudioContext | null = null;
  private master!: GainNode;
  private fx!: GainNode;
  private mus!: GainNode;
  private noise!: AudioBuffer;
  private roll!: { g: GainNode; f: BiquadFilterNode };
  private eng!: { g: GainNode; a: OscillatorNode; b: OscillatorNode; f: BiquadFilterNode };
  private amb!: GainNode;
  private hum!: { g: GainNode; a: OscillatorNode; b: OscillatorNode };
  private next = 0;
  private step = 0;
  music = true;
  sfx = true;

  unlock() {
    if (this.ac) {
      if (this.ac.state === 'suspended' && !document.hidden) void this.ac.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as never as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ac = (this.ac = new AC());
    const comp = ac.createDynamicsCompressor();
    this.master = ac.createGain();
    this.master.gain.value = 0.85;
    this.master.connect(comp).connect(ac.destination);
    this.fx = ac.createGain();
    this.mus = ac.createGain();
    this.fx.connect(this.master);
    this.mus.connect(this.master);
    this.noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    const loop = (type: BiquadFilterType, freq: number, q = 1) => {
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = this.noise;
      s.loop = true;
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      g.gain.value = 0;
      s.connect(f).connect(g).connect(this.fx);
      s.start();
      return { g, f };
    };
    this.roll = loop('bandpass', 700, 0.8);
    this.amb = loop('lowpass', 260).g;
    const a = ac.createOscillator(), b = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    a.type = 'sawtooth';
    b.type = 'square';
    f.type = 'lowpass';
    f.frequency.value = 900;
    g.gain.value = 0;
    a.connect(f);
    b.connect(f);
    f.connect(g).connect(this.fx);
    a.start();
    b.start();
    this.eng = { g, a, b, f };
    // Electric motor: two soft tones a fifth apart that climb with speed
    const h = ac.createGain(), m1 = ac.createOscillator(), m2 = ac.createOscillator();
    m1.type = 'triangle';
    m2.type = 'sine';
    h.gain.value = 0;
    m1.connect(h);
    m2.connect(h);
    h.connect(this.fx);
    m1.start();
    m2.start();
    this.hum = { g: h, a: m1, b: m2 };
    this.apply();
    this.next = ac.currentTime + 0.2;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void ac.suspend();
      else void ac.resume();
    });
  }
  apply() {
    if (!this.ac) return;
    const t = this.ac.currentTime;
    this.fx.gain.setTargetAtTime(this.sfx ? 1 : 0, t, 0.05);
    this.mus.gain.setTargetAtTime(this.music ? 0.34 : 0, t, 0.1);
  }

  private tone(f0: number, f1: number, dur: number, vol: number, type: OscillatorType = 'sine', delay = 0, out: AudioNode = this.fx) {
    const ac = this.ac!;
    const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  private burst(freq: number, dur: number, vol: number, type: BiquadFilterType = 'bandpass', delay = 0, out: AudioNode = this.fx) {
    const ac = this.ac!;
    const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = this.noise;
    f.type = type;
    f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(out);
    s.start(t, Math.random() * 1.5, dur + 0.02);
  }

  play(n: 'step' | 'jump' | 'ollie' | 'land' | 'trick' | 'grind' | 'bail' | 'coin' | 'ui' | 'back' | 'buy' | 'deny' | 'eat' | 'shutter' | 'horn' | 'beep' | 'go' | 'win' | 'check' | 'bump' | 'boost' | 'bell' | 'train' | 'brush' | 'kick' | 'splash' | 'chute' | 'clap' | 'pour' | 'miss' | 'wow' | 'door' | 'thunder' | 'sizzle' | 'dart' | 'pop' | 'whoosh', k = 1) {
    if (!this.ac || !this.sfx) return;
    const v = 0.94 + Math.random() * 0.12;
    switch (n) {
      case 'step': return this.burst(900 * v, 0.05, 0.05 * k);
      case 'jump': return this.tone(230 * v, 420, 0.13, 0.12, 'triangle');
      case 'ollie': return this.burst(1500 * v, 0.07, 0.5), this.tone(160, 90, 0.08, 0.3, 'triangle');
      case 'land': return this.burst(420 * v, 0.12, 0.45), this.tone(110, 60, 0.1, 0.3);
      case 'trick': return this.burst(2600, 0.18, 0.13, 'highpass');
      case 'grind': return this.burst(3200 * v, 0.1, 0.16);
      case 'bail': return this.burst(300, 0.35, 0.6, 'lowpass'), this.tone(200, 60, 0.35, 0.25, 'sawtooth');
      case 'coin': return this.tone(988 * v, 988, 0.07, 0.14, 'square'), this.tone(1319 * v, 1319, 0.2, 0.12, 'square', 0.07);
      case 'ui': return this.tone(620, 780, 0.06, 0.1, 'triangle');
      case 'back': return this.tone(560, 400, 0.07, 0.1, 'triangle');
      case 'buy': return this.tone(700, 700, 0.08, 0.12, 'triangle'), this.tone(1050, 1050, 0.22, 0.12, 'triangle', 0.08);
      case 'deny': return this.tone(190, 150, 0.18, 0.16, 'square');
      case 'eat': for (let i = 0; i < 4; i++) this.burst(1200 + i * 150, 0.07, 0.2, 'bandpass', i * 0.16); return;
      case 'shutter': return this.burst(3800, 0.04, 0.5, 'highpass'), this.burst(2400, 0.07, 0.4, 'highpass', 0.09);
      case 'horn': return this.tone(440, 440, 0.24, 0.07, 'sawtooth'), this.tone(554, 554, 0.24, 0.06, 'sawtooth');
      case 'beep': return this.tone(440, 440, 0.16, 0.2, 'square');
      case 'go': return this.tone(880, 880, 0.5, 0.2, 'square');
      case 'win': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, f, 0.24, 0.15, 'triangle', i * 0.12)); return;
      case 'check': return this.tone(660, 660, 0.09, 0.14, 'triangle'), this.tone(990, 990, 0.18, 0.14, 'triangle', 0.08);
      case 'bump': return this.burst(240, 0.16, 0.5, 'lowpass');
      case 'boost': return this.burst(1400, 0.5, 0.25), this.tone(200, 700, 0.4, 0.12, 'sawtooth');
      case 'bell': return this.tone(1900, 1880, 0.3, 0.1), this.tone(2500, 2480, 0.3, 0.07, 'sine', 0.05);
      case 'brush': return this.burst(520 * v, 0.22, 0.2, 'lowpass'), this.burst(3400, 0.12, 0.05, 'highpass');
      case 'kick': return this.burst(760 * v, 0.06, 0.55), this.tone(250 * v, 130, 0.09, 0.3 * k, 'triangle');
      case 'splash': return this.burst(900, 0.35, 0.35, 'lowpass'), this.burst(3000, 0.25, 0.12, 'highpass', 0.04);
      case 'chute': return this.burst(260, 0.5, 0.8, 'lowpass'), this.burst(1500, 0.2, 0.3, 'bandpass', 0.08);
      case 'clap': for (let i = 0; i < 16 * k; i++) this.burst(1300 + Math.random() * 900, 0.05, 0.09 + Math.random() * 0.08, 'bandpass', Math.random() * 1.1); return;
      case 'pour': return this.burst(1900 * v, 0.16, 0.05);
      case 'miss': return this.tone(150, 110, 0.12, 0.12, 'square');
      case 'wow': return this.tone(440, 880, 0.22, 0.1, 'triangle'), this.tone(660, 1320, 0.26, 0.08, 'triangle', 0.06);
      case 'door': return this.burst(190, 0.14, 0.7, 'lowpass'), this.burst(900, 0.04, 0.25, 'bandpass', 0.02);
      case 'thunder': return this.burst(120, 2.6, 0.9 * k, 'lowpass', 0.5), this.burst(240, 1.1, 0.5 * k, 'lowpass', 0.75), this.burst(90, 1.8, 0.7 * k, 'lowpass', 1.5);
      case 'sizzle': return this.burst(5200 * v, 0.5, 0.12, 'highpass'), this.burst(2600, 0.3, 0.08);
      case 'dart': return this.burst(2400, 0.05, 0.2, 'highpass');
      case 'pop': return this.burst(1100 * v, 0.06, 0.7, 'lowpass'), this.tone(520 * v, 180, 0.07, 0.25, 'triangle');
      case 'whoosh': return this.burst(700, 0.35, 0.3 * k), this.burst(1600, 0.25, 0.12 * k, 'bandpass', 0.05);
      case 'train': return this.tone(659, 659, 0.35, 0.12, 'triangle'), this.tone(523, 523, 0.5, 0.12, 'triangle', 0.3);
    }
  }

  /** One note or drum hit of a live performance, `delay` seconds from now. */
  note(kind: 'gitar' | 'chord' | 'bass' | 'dum' | 'tak' | 'shake' | 'gong', midi = 60, delay = 0, vol = 1) {
    if (!this.ac || !this.sfx || this.ac.state !== 'running') return;
    const f = 440 * 2 ** ((midi - 69) / 12), d = Math.max(0, delay);
    switch (kind) {
      // Plucked string: bright attack over a longer round body
      case 'gitar': return this.tone(f, f, 0.7, 0.2 * vol, 'triangle', d), this.tone(f * 2, f * 2, 0.32, 0.075 * vol, 'sawtooth', d), this.tone(f * 3, f * 3, 0.14, 0.05 * vol, 'sine', d), this.burst(2600, 0.025, 0.1 * vol, 'bandpass', d);
      case 'chord': return this.tone(f, f, 0.42, 0.05 * vol, 'triangle', d), this.tone(f * 2.002, f * 2.002, 0.2, 0.014 * vol, 'sawtooth', d);
      case 'bass': return this.tone(f, f, 0.36, 0.3 * vol, 'sine', d), this.tone(f * 2, f * 2, 0.16, 0.06 * vol, 'triangle', d);
      case 'dum': return this.tone(165, 78, 0.2, 0.42 * vol, 'sine', d), this.burst(420, 0.05, 0.16 * vol, 'lowpass', d);
      case 'tak': return this.burst(2300, 0.045, 0.26 * vol, 'bandpass', d), this.tone(480, 390, 0.05, 0.1 * vol, 'triangle', d);
      case 'shake': return this.burst(7200, 0.04, 0.05 * vol, 'highpass', d);
      case 'gong': return this.tone(98, 96, 1.6, 0.3 * vol, 'sine', d), this.tone(147, 145, 1.1, 0.1 * vol, 'sine', d);
    }
  }
  /** While a performance is on, the city's own music rests. */
  hush = false;

  /** Continuous sounds: skateboard wheels or tyres, kart engine, city hum, wind, and an electric motor (0 is off, 1 is flat out). */
  mix(roll: number, engine: number, rev: number, city: number, wind = 0, motor = 0) {
    if (!this.ac) return;
    const t = this.ac.currentTime;
    this.roll.g.gain.setTargetAtTime(roll * 0.2 + wind * 0.17, t, 0.05);
    this.roll.f.frequency.setTargetAtTime(420 + roll * 900 + wind * 1300, t, 0.08);
    this.eng.g.gain.setTargetAtTime(engine * 0.05, t, 0.05);
    this.eng.a.frequency.setTargetAtTime(48 + rev * 120, t, 0.05);
    this.eng.b.frequency.setTargetAtTime(24.3 + rev * 60, t, 0.05);
    this.eng.f.frequency.setTargetAtTime(500 + rev * 1500, t, 0.05);
    this.amb.gain.setTargetAtTime(city * 0.11, t, 0.5);
    this.hum.g.gain.setTargetAtTime(motor > 0.02 ? 0.012 + motor * 0.03 : 0, t, 0.08);
    this.hum.a.frequency.setTargetAtTime(130 + motor * 420, t, 0.06);
    this.hum.b.frequency.setTargetAtTime(196 + motor * 628, t, 0.06);
    if (this.music && !this.hush) this.sequence();
  }

  /** Laid-back city groove: four chords, soft keys, bass and brushed drums. */
  private sequence() {
    const ac = this.ac!, S = 60 / 86 / 4;
    if (this.next < ac.currentTime - 1) this.next = ac.currentTime + 0.05;
    const CH = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 65]];
    const PEN = [69, 72, 74, 76, 79, 81];
    const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
    while (this.next < ac.currentTime + 0.15) {
      const i = this.step % 16, bar = Math.floor(this.step / 16), c = CH[bar % 4], d = this.next - ac.currentTime + (i % 2 ? S * 0.16 : 0);
      if (i === 0 || i === 7) for (const n of c) this.tone(hz(n), hz(n), i ? 0.5 : 1, 0.045, 'triangle', d, this.mus);
      if (i === 0 || i === 6 || i === 10) this.tone(hz(c[0] - 24), hz(c[0] - 24), 0.32, 0.3, 'sine', d, this.mus);
      if (i % 8 === 0) this.tone(120, 42, 0.16, 0.42, 'sine', d, this.mus);
      if (i % 8 === 4) this.burst(1700, 0.13, 0.16, 'bandpass', d, this.mus);
      if (i % 2 === 0) this.burst(7500, 0.035, 0.045, 'highpass', d, this.mus);
      const h = Math.sin(this.step * 12.9898 + bar * 4.1) * 43758.5;
      const r = h - Math.floor(h);
      if (bar % 8 > 1 && r > 0.72) {
        const n = PEN[Math.floor(r * 97) % PEN.length];
        this.tone(hz(n), hz(n), 0.42, 0.055, 'sine', d, this.mus);
      }
      this.next += S;
      this.step++;
    }
  }
}
