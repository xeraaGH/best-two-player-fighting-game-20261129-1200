// audio.js — all sound is synthesized with WebAudio, no audio files.
// Short blips and noise bursts: a hit thud, a block clink, a special whoosh,
// a round bell, and a low tide drone underneath.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
    this.droneNodes = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startDrone();
  }

  startDrone() {
    // A slow, quiet tide: two detuned sines breathing against each other.
    const o1 = this.ctx.createOscillator();
    const o2 = this.ctx.createOscillator();
    o1.type = 'sine'; o1.frequency.value = 55;
    o2.type = 'sine'; o2.frequency.value = 55.7;
    const g = this.ctx.createGain();
    g.gain.value = 0.045;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.08;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain); lfoGain.connect(g.gain);
    o1.connect(g); o2.connect(g); g.connect(this.master);
    o1.start(); o2.start(); lfo.start();
    this.droneNodes = [o1, o2, lfo];
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  blip(freq, dur, type = 'square', vol = 0.2, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  noise(dur, vol = 0.25, lowpass = 1200) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = lowpass;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t);
  }

  hit(heavy = false) {
    this.noise(heavy ? 0.16 : 0.09, heavy ? 0.4 : 0.25, heavy ? 900 : 1600);
    this.blip(heavy ? 110 : 170, 0.12, 'triangle', 0.3, 55);
  }

  block() {
    this.blip(880, 0.07, 'square', 0.12, 660);
    this.noise(0.05, 0.12, 3200);
  }

  whiff() { this.noise(0.08, 0.08, 2400); }

  special() {
    this.blip(220, 0.35, 'sawtooth', 0.18, 880);
    this.noise(0.35, 0.2, 900);
  }

  bell() {
    this.blip(660, 0.5, 'sine', 0.3);
    this.blip(990, 0.7, 'sine', 0.2);
  }

  ko() {
    this.noise(0.5, 0.4, 500);
    this.blip(80, 0.6, 'sawtooth', 0.3, 40);
  }
}
