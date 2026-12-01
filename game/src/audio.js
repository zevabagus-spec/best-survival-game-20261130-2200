// All sound is synthesized with WebAudio — no files, no network. Short noise
// and tone blips stand in for chops, bites, crackles and howls; a low filtered
// noise loop breathes as wind and rain underneath. Everything is created
// lazily on the first user gesture, as browsers require.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.windGain = null;
  }

  /** Create the context on first interaction; safe to call every frame. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.ctx = new AudioCtor();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    this.startWind();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  /** A slow loop of filtered noise: the vale's weather, always underneath. */
  startWind() {
    const ctx = this.ctx;
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; // brown-ish, soft
      data[i] = last * 3.2;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.05;
    source.connect(filter).connect(this.windGain).connect(this.master);
    source.start();
  }

  /** Rain loudens the wind bed; call when the weather changes. */
  setRain(intensity) {
    if (this.windGain) this.windGain.gain.value = 0.05 + intensity * 0.1;
  }

  tone(freqFrom, freqTo, seconds, type = 'sine', volume = 0.2, delay = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  noise(seconds, volume = 0.2, freq = 1200, delay = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const start = ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(this.master);
    source.start(start);
  }

  chop() { this.noise(0.07, 0.25, 700); }
  pickup() { this.tone(520, 880, 0.09, 'triangle', 0.16); }
  craftDone() { this.tone(330, 330, 0.08, 'square', 0.1); this.tone(495, 495, 0.1, 'square', 0.1, 0.08); }
  denied() { this.tone(160, 110, 0.14, 'sawtooth', 0.12); }
  eat() { this.noise(0.12, 0.15, 500); this.tone(240, 180, 0.1, 'sine', 0.1, 0.05); }
  cook() { this.noise(0.3, 0.1, 900); this.tone(196, 262, 0.16, 'triangle', 0.1, 0.05); this.tone(262, 330, 0.14, 'triangle', 0.09, 0.2); }
  swing() { this.noise(0.09, 0.1, 2400); }
  hitFlesh() { this.noise(0.08, 0.28, 320); }
  hurt() { this.tone(220, 90, 0.22, 'sawtooth', 0.2); this.noise(0.12, 0.2, 400); }
  bite() { this.noise(0.1, 0.3, 260); }
  trapSnap() { this.noise(0.06, 0.35, 1800); this.tone(180, 60, 0.16, 'square', 0.18, 0.03); }
  crackle() { this.noise(0.05 + Math.random() * 0.05, 0.05, 2600 + Math.random() * 800); }
  howl() {
    this.tone(380, 640, 0.7, 'sine', 0.07);
    this.tone(392, 655, 0.7, 'sine', 0.05, 0.05);
  }
  wraithCry() { this.tone(880, 420, 0.8, 'sine', 0.06); this.tone(1320, 630, 0.8, 'triangle', 0.03, 0.1); }
  thunder() { this.noise(0.9, 0.3, 140); this.noise(0.4, 0.18, 300, 0.08); }
  dawn() { this.tone(392, 392, 0.14, 'triangle', 0.1); this.tone(523, 523, 0.18, 'triangle', 0.1, 0.13); }
  win() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, f, 0.22, 'triangle', 0.12, i * 0.15)); }
  gameOver() { this.tone(320, 60, 1.1, 'sawtooth', 0.16); }
}
