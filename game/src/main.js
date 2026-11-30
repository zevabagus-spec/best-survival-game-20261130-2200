// Ashenvale — game loop and state machine. Wires input, world, creatures,
// crafting, rendering and sound together; owns the clock, the day, and the
// win/lose conditions.
import { WORLD, DAY, PLAYER, WEATHER, RECIPES } from './config.js';
import { clamp, lerp, mulberry32 } from './random.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { World } from './world.js';
import { WolfPack, Fireflies } from './creatures.js';
import { Keeper } from './player.js';
import { craft, eatFromPack, attack, canAfford } from './crafting.js';
import { Renderer } from './render.js';
import { stageShot } from './shots.js';

export class Game {
  constructor(canvas, seed = 20261130) {
    this.canvas = canvas;
    this.seed = seed;
    this.renderer = new Renderer(canvas);
    this.input = new Input();
    this.input.attach(canvas);
    this.sounds = new SoundBank();
    this.reset();
    this.screen = 'title';
    this.time = 0;
    this.flash = 0;
    this.toast = '';
    this.toastTimer = 0;
    this.shotMode = false;
  }

  reset() {
    this.world = new World(this.seed);
    this.wolves = new WolfPack(this.seed);
    this.fireflies = new Fireflies(this.seed);
    this.player = new Keeper(this.world.hearth.x, this.world.hearth.y + 60);
    this.day = 1;
    this.dayTime = 0.05;
    this.daylight = 1;
    this.nightNumber = 0;
    this.nightSpawned = false;
    this.raining = false;
    this.rainTimer = 0;
    this.rainToday = false;
    this.fog = 0;
    this.craftOpen = false;
    this.wolvesSlain = 0;
    this.gathered = 0;
    this.built = 0;
    this.crackleTimer = 0;
    this.rng = mulberry32(this.seed ^ 0xabcd);
    this.updateDaylight();
  }

  get isNight() {
    return this.dayTime >= DAY.nightStart && this.dayTime < DAY.nightEnd;
  }

  updateDaylight() {
    const t = this.dayTime;
    if (t < DAY.dawnEnd) this.daylight = lerp(0.25, 1, t / DAY.dawnEnd);
    else if (t < DAY.duskStart) this.daylight = 1;
    else if (t < DAY.nightStart) this.daylight = lerp(1, 0.1, (t - DAY.duskStart) / (DAY.nightStart - DAY.duskStart));
    else if (t < DAY.nightEnd) this.daylight = 0.1;
    else this.daylight = lerp(0.1, 1, (t - DAY.nightEnd) / (1 - DAY.nightEnd));
  }

  showToast(message) {
    this.toast = message;
    this.toastTimer = 3.2;
  }

  canAfford(recipeId) {
    return canAfford(recipeId, this.player.inventory);
  }

  start() {
    this.screen = 'play';
    this.sounds.unlock();
    this.showToast('Gather wood and stone before dusk — the wolves come at night.');
  }

  restart() {
    this.reset();
    this.screen = 'play';
    this.showToast('A new dawn. Gather, build, endure.');
  }

  /** Advance the clock one day-step; spawn the night's wolves at dusk. */
  advanceClock(dt) {
    const before = this.dayTime;
    this.dayTime += dt / DAY.lengthSeconds;
    if (this.dayTime >= 1) {
      this.dayTime -= 1;
      this.day += 1;
      this.rainToday = false;
      this.nightSpawned = false;
      this.sounds.dawn();
      this.showToast(`Dawn of day ${this.day}. The wolves melt back into the trees.`);
      if (this.day > DAY.daysToWin) {
        this.screen = 'win';
        this.sounds.win();
      }
    }
    // Rain: one front per day, starting somewhere in the afternoon.
    if (!this.rainToday && this.dayTime > 0.45 && this.rng() < WEATHER.rainChancePerDay * dt * 8) {
      this.rainToday = true;
      this.raining = true;
      this.rainTimer = WEATHER.rainSeconds;
    }
    if (this.raining) {
      this.rainTimer -= dt;
      if (this.rainTimer <= 0) this.raining = false;
    }
    this.fog = this.raining ? 0.7 : Math.max(0, this.fog - dt * 0.05);
    if (!this.nightSpawned && this.dayTime >= DAY.nightStart && before < DAY.nightStart) {
      this.nightNumber += 1;
      this.nightSpawned = true;
      const count = this.wolves.spawnNight(this.nightNumber, this.player.x, this.player.y);
      this.showToast(`Night ${this.nightNumber}: ${count} ember wolves are hunting. Stay by the fire!`);
      this.sounds.howl();
    }
    this.updateDaylight();
  }

  update(dt) {
    this.time += dt;
    this.flash = Math.max(0, this.flash - dt * 2);
    this.toastTimer = Math.max(0, this.toastTimer - dt);
    if (this.screen === 'title') {
      if (this.input.anyKeyPressed || this.input.mouseClicked) this.start();
      return;
    }
    if (this.screen === 'over' || this.screen === 'win') {
      if (this.input.wasPressed('KeyR') || this.input.mouseClicked) this.restart();
      return;
    }
    // Play screen.
    if (this.input.wasPressed('KeyM')) {
      const muted = this.sounds.toggleMute();
      this.showToast(muted ? 'Sound off.' : 'Sound on.');
    }
    if (this.input.wasPressed('KeyC') || this.input.wasPressed('Escape')) {
      this.craftOpen = !this.craftOpen;
      this.sounds.unlock();
    }
    if (this.craftOpen) {
      for (const id of Object.keys(RECIPES)) {
        if (this.input.wasPressed(`Digit${RECIPES[id].key}`)) {
          const result = craft(id, this);
          this.showToast(result.message);
          if (result.ok) {
            this.sounds.craft();
            if (RECIPES[id].build) this.built += 1;
          } else {
            this.sounds.denied();
          }
        }
      }
      this.input.endFrame();
      return;
    }
    // Eating from the pack: 1 = berry, 2 = mushroom.
    if (this.input.wasPressed('Digit1')) {
      const result = eatFromPack('berry', this.player);
      this.showToast(result.message);
      if (result.ok) this.sounds.eat();
    }
    if (this.input.wasPressed('Digit2')) {
      const result = eatFromPack('mushroom', this.player);
      this.showToast(result.message);
      if (result.ok) this.sounds.eat();
    }
    const move = this.input.moveVector();
    this.player.move(move, dt, this.world, this.raining);
    // Aim the axe at the mouse (screen pixels divided by the camera zoom).
    const cam = this.renderer.cameraFor(this.player);
    const zoom = this.renderer.zoom;
    this.player.aimAt(this.input.mouseX / zoom + cam.x, this.input.mouseY / zoom + cam.y);
    if (this.input.down('KeyE')) {
      const got = this.player.gather(this.world, dt, this.sounds);
      if (got) {
        this.gathered += got.amount;
        this.showToast(`+${got.amount} ${got.resource}`);
      }
    } else {
      this.player.gatherTarget = null;
      this.player.gatherProgress = 0;
    }
    if (this.input.mouseDown || this.input.mouseClicked) {
      const kills = attack(this.player, this.wolves, this.sounds);
      this.wolvesSlain += kills;
    }
    this.advanceClock(dt);
    this.world.update(dt);
    this.fireflies.update(dt);
    const nearFire = this.world.nearFire(this.player.x, this.player.y, PLAYER.warmthRadius);
    const trouble = this.player.tickNeeds(dt, this.isNight, nearFire, this.raining);
    if (trouble === 'starving') this.showToast('Starving! Eat berries — or cook a stew by the fire.');
    if (trouble === 'freezing') this.showToast('Freezing! Get to a campfire or light a torch.');
    const events = this.wolves.update(dt, this.isNight, this.player, this.world, this.raining);
    for (const event of events) {
      if (event.type === 'bite') {
        this.player.hurt(event.damage, this.sounds);
        this.flash = 1;
      } else if (event.type === 'howl') {
        this.sounds.howl();
      }
    }
    // Fire crackle when the keeper stands by a lit campfire.
    this.crackleTimer -= dt;
    if (nearFire && this.crackleTimer <= 0) {
      this.crackleTimer = 0.9;
      this.sounds.crackle();
    }
    if (!this.player.alive) {
      this.screen = 'over';
      this.sounds.gameOver();
    }
  }

  render() {
    this.renderer.draw(this);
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
  // Screenshot mode: stage the scene and draw exactly one frame. No loop, no
  // input, no sound — the frame is the renderer's own output, deterministic.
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
    game.input.endFrame();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
