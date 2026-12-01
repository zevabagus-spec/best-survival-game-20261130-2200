// Ashenvale — the game itself: the state machine and the clock. This file
// owns the day, the weather, and the win and lose conditions, and wires the
// keeper, the creatures, the world, the effects, the renderer, the HUD and
// the sound together once per frame. Every other file does one job; this one
// conducts.
import { DAY, WEATHER, RECIPES, KEEPER } from './config.js';
import { lerp, mulberry32 } from './random.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { World } from './world.js';
import { CreaturePack, Fireflies } from './creatures.js';
import { Keeper } from './player.js';
import { craft, attack } from './crafting.js';
import { Effects } from './effects.js';
import { Renderer } from './render.js';
import { Hud } from './hud.js';
import { stageShot } from './shots.js';

export class Game {
  constructor(canvas, seed = 20261130) {
    this.canvas = canvas;
    this.seed = seed;
    this.renderer = new Renderer(canvas);
    this.hud = new Hud();
    this.input = new Input();
    this.input.attach(canvas);
    this.sounds = new SoundBank();
    this.effects = new Effects();
    this.reset();
    this.screen = 'title';
    this.time = 0;
    this.toast = '';
    this.toastTimer = 0;
    this.aimPoint = { x: this.player.x + 100, y: this.player.y };
    this.shotMode = false;
  }

  reset() {
    this.world = new World(this.seed);
    this.creatures = new CreaturePack(this.seed);
    this.fireflies = new Fireflies(this.seed);
    this.player = new Keeper(this.world.hearth.x, this.world.hearth.y + 70);
    this.creatures.spawnBoars(this.player.x, this.player.y);
    this.day = 1;
    this.dayTime = 0.06;
    this.daylight = 1;
    this.nightNumber = 0;
    this.nightSpawned = false;
    this.nightsEndured = 0;
    this.raining = false;
    this.stormy = false;
    this.rainTimer = 0;
    this.rainToday = false;
    this.lightningTimer = 3;
    this.fog = 0;
    this.craftOpen = false;
    this.gathered = 0;
    this.built = 0;
    this.slain = 0;
    this.crackleTimer = 0;
    this.warnCooldown = 0;
    this.rng = mulberry32(this.seed ^ 0xd15c);
    this.effects = new Effects();
    this.updateDaylight();
  }

  get isNight() {
    return this.dayTime >= DAY.nightStart && this.dayTime < DAY.nightEnd;
  }

  updateDaylight() {
    const t = this.dayTime;
    if (t < DAY.dawnEnd) this.daylight = lerp(0.22, 1, t / DAY.dawnEnd);
    else if (t < DAY.duskStart) this.daylight = 1;
    else if (t < DAY.nightStart) this.daylight = lerp(1, 0.08, (t - DAY.duskStart) / (DAY.nightStart - DAY.duskStart));
    else if (t < DAY.nightEnd) this.daylight = 0.08;
    else this.daylight = lerp(0.08, 1, (t - DAY.nightEnd) / (1 - DAY.nightEnd));
  }

  showToast(message, seconds = 3.4) {
    this.toast = message;
    this.toastTimer = seconds;
  }

  start() {
    this.screen = 'play';
    this.sounds.unlock();
    this.showToast('Gather by day. Build the fire before dusk. Survive five dawns.', 4.5);
  }

  restart() {
    this.reset();
    this.screen = 'play';
    this.sounds.unlock();
    this.showToast('A new keeper takes up the axe. The hearth is cold — light it.');
  }

  /** The clock: dawn ends a night, dusk begins one, weather rolls through. */
  advanceClock(dt) {
    const before = this.dayTime;
    this.dayTime += dt / DAY.lengthSeconds;
    if (this.dayTime >= 1) {
      this.dayTime -= 1;
      this.day += 1;
      this.rainToday = false;
      if (this.nightSpawned) {
        this.nightsEndured += 1;
        this.nightSpawned = false;
      }
      this.creatures.clearNightHunters();
      this.sounds.dawn();
      if (this.day > DAY.daysToWin) {
        this.screen = 'win';
        this.sounds.win();
      } else {
        this.showToast(`Dawn of day ${this.day}. The hunters melt back into the trees.`, 4);
      }
    }
    if (!this.nightSpawned && this.dayTime >= DAY.nightStart && before < DAY.nightStart) {
      this.nightNumber += 1;
      this.nightSpawned = true;
      const came = this.creatures.spawnNight(this.nightNumber, this.player.x, this.player.y);
      const extra = came.wraiths > 0 ? ` — and ${came.wraiths} hollow wraith${came.wraiths > 1 ? 's' : ''}` : '';
      this.showToast(`Night ${this.nightNumber}: ${came.wolves} ember wolves${extra}. Stay in the light!`, 4.5);
      this.sounds.howl();
      if (came.wraiths > 0) this.sounds.wraithCry();
    }
    // One weather front a day, from mid-morning on.
    if (!this.rainToday && this.dayTime > 0.3 && this.dayTime < 0.8 && this.rng() < WEATHER.rainChancePerDay * dt * 2.2) {
      this.rainToday = true;
      this.raining = true;
      this.stormy = this.rng() < WEATHER.stormChance;
      this.rainTimer = WEATHER.rainSeconds;
      this.effects.seedRain(120);
      this.sounds.setRain(1);
      this.showToast(this.stormy ? 'A storm rolls over the vale.' : 'Rain. Fires burn low; clothes soak cold.');
    }
    if (this.raining) {
      this.rainTimer -= dt;
      if (this.stormy) {
        this.lightningTimer -= dt;
        if (this.lightningTimer <= 0) {
          this.lightningTimer = WEATHER.lightningEveryMin + this.rng() * WEATHER.lightningEveryVar;
          this.effects.lightning();
          this.sounds.thunder();
        }
      }
      if (this.rainTimer <= 0) {
        this.raining = false;
        this.stormy = false;
        this.sounds.setRain(0);
      }
      this.fog = Math.min(0.85, this.fog + dt * 0.1);
    } else {
      this.fog = Math.max(0, this.fog - dt * 0.045);
    }
    this.updateDaylight();
  }

  update(dt) {
    this.time += dt;
    this.toastTimer = Math.max(0, this.toastTimer - dt);
    this.warnCooldown = Math.max(0, this.warnCooldown - dt);
    this.effects.update(dt);
    if (this.screen === 'title') {
      this.fireflies.update(dt);
      if (this.input.anyKey || this.input.mouseClicked) this.start();
      this.input.endFrame();
      return;
    }
    if (this.screen === 'over' || this.screen === 'win') {
      if (this.input.wasPressed('KeyR') || this.input.mouseClicked) this.restart();
      this.input.endFrame();
      return;
    }
    // ---- play ----
    if (this.input.wasPressed('KeyM')) {
      const muted = this.sounds.toggleMute();
      this.showToast(muted ? 'Sound off.' : 'Sound on.');
    }
    if (this.input.wasPressed('KeyC') || this.input.wasPressed('Escape')) {
      this.craftOpen = !this.craftOpen;
      this.sounds.unlock();
    }
    // Aim: the mouse in world space, through last frame's camera.
    const cam = this.renderer.camera;
    const zoom = this.renderer.zoom;
    this.aimPoint = {
      x: this.input.mouseX / zoom + cam.x,
      y: this.input.mouseY / zoom + cam.y,
    };
    this.player.aimAt(this.aimPoint.x, this.aimPoint.y);

    if (this.craftOpen) {
      for (const id of Object.keys(RECIPES)) {
        if (this.input.wasPressed(`Digit${RECIPES[id].key}`)) {
          const result = craft(id, this);
          this.showToast(result.message);
          if (result.ok) {
            if (id === 'stew' || id === 'roast') this.sounds.cook();
            else this.sounds.craftDone();
            if (result.built) this.built += 1;
          } else {
            this.sounds.denied();
          }
        }
      }
      this.input.endFrame();
      return;
    }
    // Eating from the pack: 1 berry, 2 mushroom, 3 meat.
    const eatKeys = { Digit1: 'berry', Digit2: 'mushroom', Digit3: 'meat' };
    for (const [code, res] of Object.entries(eatKeys)) {
      if (this.input.wasPressed(code)) {
        const result = this.player.eat(res);
        this.showToast(result.message);
        if (result.ok) this.sounds.eat(); else this.sounds.denied();
      }
    }
    const move = this.input.moveVector();
    this.player.move(move, dt, this.world, this.raining, this.input.sprinting);
    if (this.input.down('KeyE')) {
      const got = this.player.gather(this.world, dt, this.sounds, this.effects);
      if (got) this.gathered += got.amount;
    } else if (!this.player.moving) {
      this.player.gatherTarget = null;
      this.player.gatherProgress = 0;
    }
    if (this.input.mouseHeld || this.input.mouseClicked) {
      const kills = attack(this.player, this.creatures, this.sounds, this.effects);
      if (kills.length > 0) {
        this.slain += kills.length;
        this.effects.addShake(2);
      }
    }
    this.advanceClock(dt);
    this.world.update(dt, this.effects);
    this.fireflies.update(dt);
    // Campfire embers and crackle: the hearth feels alive up close.
    const nearFire = this.world.nearFire(this.player.x, this.player.y, KEEPER.warmthRadius);
    for (const b of this.world.buildings) {
      if (b.kind === 'campfire' && b.lit && Math.random() < dt * 7) {
        this.effects.ember(b.x, b.y);
      }
    }
    this.crackleTimer -= dt;
    if (nearFire && this.crackleTimer <= 0) {
      this.crackleTimer = 0.8;
      this.sounds.crackle();
    }
    const trouble = this.player.tickNeeds(dt, this.isNight, nearFire, this.raining);
    if (trouble && this.warnCooldown <= 0) {
      this.warnCooldown = 6;
      this.showToast(trouble === 'starving'
        ? 'Starving! Eat — berries now, a stew or roast by the fire.'
        : 'Freezing! Get to a campfire, or light a torch and keep moving.', 3.6);
    }
    const events = this.creatures.update(dt, this.isNight, this.player, this.world, this.effects);
    for (const event of events) {
      if (event.type === 'bite') {
        this.player.hurt(event.damage, this.sounds);
        this.effects.addShake(4);
        this.effects.burst(this.player.x, this.player.y - 8, '#d6536f', 6);
      } else if (event.type === 'trapped') {
        this.sounds.trapSnap();
        this.effects.addShake(1.5);
        this.showToast(`A snare snaps shut on a ${event.kind}!`);
      }
    }
    if (!this.player.alive) {
      this.screen = 'over';
      this.sounds.gameOver();
    }
    this.input.endFrame();
  }

  render() {
    this.renderer.draw(this);
    const { ctx } = this.renderer;
    ctx.setTransform(this.renderer.dpr, 0, 0, this.renderer.dpr, 0, 0);
    this.hud.draw(ctx, this, this.renderer.width, this.renderer.height);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
}

// ---- boot ----

const canvas = document.getElementById('game');
const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const game = new Game(canvas, Number.isFinite(seedParam) && seedParam > 0 ? seedParam : 20261130);

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  game.renderer.resize(window.innerWidth, window.innerHeight, dpr);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const shot = params.get('shot');
if (shot) {
  // Screenshot mode: stage one real scene through the game's own systems and
  // draw exactly one frame. No loop, no input — the frame is the game's own
  // rendering of a state its rules can truly reach.
  game.shotMode = true;
  stageShot(shot, game);
  game.render();
  document.getElementById('status').textContent = `Ashenvale screenshot scene: ${shot}`;
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.update(dt);
    game.render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
