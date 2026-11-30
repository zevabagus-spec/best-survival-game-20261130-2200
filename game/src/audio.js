// Every sound is synthesized with WebAudio — no audio files, no network.
// Each effect is a few oscillators or a burst of filtered noise, kept short so
// it reads instantly when the player acts.
export class SoundBank {
  constructor() {
    this.context = null;
    this.master = null;
    this.muted = false;
    this.crackleTimer = null;
  }

  /** Create the audio context on the first user gesture (browsers require it). */
  unlock() {
    if (this.context) {
      if (this.context.state === 'suspended') void this.context.resume();
      return;
    }
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return;
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.context.destination);
    } catch {
      this.context = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.35;
    return this.muted;
  }

  /** A short tone that slides from `fromHz` to `toHz`. */
  tone(fromHz, toHz, seconds, type = 'sine', volume = 0.5) {
    if (!this.context || this.muted) return;
    const now = this.context.currentTime;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(fromHz, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, toHz), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  /** A burst of white noise through a low-pass filter. */
  noise(seconds, cutoffHz, volume = 0.4) {
    if (!this.context || this.muted) return;
    const now = this.context.currentTime;
    const length = Math.max(1, Math.floor(this.context.sampleRate * seconds));
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoffHz;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(now);
  }

  chop() {
    this.noise(0.08, 900, 0.5);
    this.tone(180, 90, 0.08, 'triangle', 0.3);
  }

  pickup() {
    this.tone(660, 990, 0.09, 'sine', 0.4);
  }

  craft() {
    this.tone(330, 330, 0.07, 'square', 0.25);
    setTimeout(() => this.tone(495, 495, 0.09, 'square', 0.25), 70);
    setTimeout(() => this.tone(660, 660, 0.12, 'square', 0.25), 140);
  }

  eat() {
    this.tone(300, 220, 0.1, 'sine', 0.4);
    setTimeout(() => this.tone(280, 200, 0.1, 'sine', 0.35), 110);
  }

  hurt() {
    this.tone(220, 70, 0.25, 'sawtooth', 0.45);
    this.noise(0.15, 500, 0.3);
  }

  swing() {
    this.noise(0.1, 2400, 0.25);
  }

  hit() {
    this.noise(0.07, 1200, 0.5);
    this.tone(160, 60, 0.1, 'triangle', 0.4);
  }

  wolfDie() {
    this.tone(320, 60, 0.4, 'sawtooth', 0.3);
  }

  /** A distant howl: two sliding tones a fifth apart, fading slowly. */
  howl() {
    this.tone(520, 780, 1.1, 'sine', 0.16);
    setTimeout(() => this.tone(390, 585, 1.0, 'sine', 0.12), 120);
  }

  dawn() {
    this.tone(262, 262, 0.15, 'sine', 0.3);
    setTimeout(() => this.tone(330, 330, 0.15, 'sine', 0.3), 150);
    setTimeout(() => this.tone(392, 392, 0.3, 'sine', 0.3), 300);
  }

  gameOver() {
    this.tone(392, 392, 0.3, 'triangle', 0.35);
    setTimeout(() => this.tone(311, 311, 0.3, 'triangle', 0.35), 300);
    setTimeout(() => this.tone(233, 180, 0.7, 'triangle', 0.35), 600);
  }

  win() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((note, i) => {
      setTimeout(() => this.tone(note, note, 0.35, 'sine', 0.35), i * 160);
    });
  }

  denied() {
    this.tone(140, 110, 0.12, 'square', 0.25);
  }

  /** A soft crackle while a campfire burns nearby; call once per second. */
  crackle() {
    if (!this.context || this.muted) return;
    this.noise(0.05, 3000, 0.08);
  }
}
