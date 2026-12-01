// Transient visual feedback: the layer that makes actions read instantly.
// Embers rise off campfires, sparks fly off struck flint, rain streaks the
// storm, and floaters — little rising labels like "+1 pinewood" or "-34" —
// tell the player what just happened without a single menu opening. Screen
// shake and the lightning flash live here too.
import { clamp } from './random.js';

export class Effects {
  constructor() {
    this.particles = [];
    this.floaters = [];
    this.shake = 0;
    this.flash = 0;      // lightning / white flash, 0..1
    this.rainDrops = [];
  }

  /** Small coloured motes that drift up and fade. */
  spark(x, y, color) {
    this.particles.push({
      x, y, vx: (Math.random() - 0.5) * 30, vy: -22 - Math.random() * 30,
      life: 0.45, age: 0, size: 2.4, color, gravity: -12,
    });
  }

  /** A burst of motes in every direction — hits, deaths, snare snaps. */
  burst(x, y, color, count = 8) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 34 + Math.random() * 80;
      this.particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 18,
        life: 0.5 + Math.random() * 0.3, age: 0, size: 2 + Math.random() * 2.2, color, gravity: 130,
      });
    }
  }

  /** A campfire ember: slow, orange, long-lived, born at the fire's heart. */
  ember(x, y) {
    this.particles.push({
      x: x + (Math.random() - 0.5) * 16, y: y - 4,
      vx: (Math.random() - 0.5) * 9, vy: -26 - Math.random() * 22,
      life: 1.15, age: 0, size: 1.8 + Math.random() * 1.6,
      color: Math.random() < 0.4 ? '#ffd76a' : '#ff8a3c', gravity: -6,
    });
  }

  /** A rising text label. The game's whole conversation with the player. */
  floater(x, y, text, color = '#ffe9a8') {
    this.floaters.push({ x, y, text, color, age: 0, life: 1.15 });
    if (this.floaters.length > 14) this.floaters.shift();
  }

  addShake(amount) {
    this.shake = Math.min(9, this.shake + amount);
  }

  lightning() {
    this.flash = 1;
    this.addShake(2.5);
  }

  /** Rain streak seeds, recycled as they fall past the camera. */
  seedRain(count) {
    while (this.rainDrops.length < count) {
      this.rainDrops.push({ x: Math.random(), y: Math.random(), speed: 0.9 + Math.random() * 0.5 });
    }
  }

  update(dt) {
    for (const p of this.particles) {
      p.age += dt;
      p.vy += (p.gravity ?? 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.age < p.life);
    for (const f of this.floaters) {
      f.age += dt;
      f.y -= dt * 34;
    }
    this.floaters = this.floaters.filter((f) => f.age < f.life);
    this.shake = Math.max(0, this.shake - dt * 16);
    this.flash = Math.max(0, this.flash - dt * 2.6);
    for (const d of this.rainDrops) {
      d.y += dt * d.speed;
      if (d.y > 1) { d.y -= 1; d.x = Math.random(); }
    }
  }

  /** Camera offset for the current shake, decaying and random each frame. */
  shakeOffset() {
    if (this.shake <= 0.05) return { x: 0, y: 0 };
    return {
      x: (Math.random() - 0.5) * 2 * this.shake,
      y: (Math.random() - 0.5) * 2 * this.shake,
    };
  }

  particleAlpha(p) {
    return clamp(1 - p.age / p.life, 0, 1);
  }
}
