// The keeper of the last hearth: movement, gathering, and the four needs —
// health, hunger, warmth, stamina — that every system in the vale presses on.
// The keeper does not know about wolves or weather fronts; the game tells it
// each frame whether it is night, whether it rains, and whether a fire is near.
import { KEEPER } from './config.js';
import { clamp, distance } from './random.js';

// The names the pack and the floaters use for what a node yields.
const YIELD_NAMES = {
  wood: 'pinewood', stone: 'flintstone', berry: 'emberberries',
  mushroom: 'chanterelles', meat: 'meat',
};

export class Keeper {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.facing = -Math.PI / 2;
    this.health = KEEPER.maxHealth;
    this.hunger = KEEPER.maxHunger;
    this.warmth = KEEPER.maxWarmth;
    this.stamina = KEEPER.maxStamina;
    this.inventory = { wood: 0, stone: 0, berry: 0, mushroom: 0, meat: 0 };
    this.torch = false;
    this.gatherTarget = null;
    this.gatherProgress = 0;
    this.attackTimer = 0;
    this.swingTimer = 0;   // >0 while the axe arc is drawn
    this.hurtTimer = 0;    // brief invulnerability + red flash after a bite
    this.stepPhase = 0;    // drives the walk bob
    this.moving = false;
    this.sprinting = false;
  }

  get alive() {
    return this.health > 0;
  }

  /** Warmth state in words, for the HUD and the toasts. */
  get coldState() {
    if (this.warmth > 55) return 'warm';
    if (this.warmth > 28) return 'chilled';
    return 'freezing';
  }

  move(vector, dt, world, raining, wantSprint) {
    this.moving = vector.x !== 0 || vector.y !== 0;
    this.sprinting = this.moving && wantSprint && this.stamina > 4;
    let speed = raining ? KEEPER.rainSpeed : KEEPER.walkSpeed;
    if (this.sprinting) speed += KEEPER.sprintBonus;
    if (this.moving) {
      const next = world.collide(this.x + vector.x * speed * dt, this.y + vector.y * speed * dt, KEEPER.radius);
      this.x = next.x;
      this.y = next.y;
      this.facing = Math.atan2(vector.y, vector.x);
      this.stepPhase += dt * (this.sprinting ? 13 : 10);
      this.gatherTarget = null;
      this.gatherProgress = 0;
    }
    if (this.sprinting) this.stamina = clamp(this.stamina - KEEPER.staminaDrainSprint * dt, 0, KEEPER.maxStamina);
    else this.stamina = clamp(this.stamina + KEEPER.staminaRegen * dt, 0, KEEPER.maxStamina);
  }

  aimAt(worldX, worldY) {
    if (distance(worldX, worldY, this.x, this.y) > 8) {
      this.facing = Math.atan2(worldY - this.y, worldX - this.x);
    }
  }

  /**
   * Hold-to-gather: stand by a node and fill the progress ring; each filled
   * ring strikes the node once. Returns { resource, amount } on a yield.
   */
  gather(world, dt, sounds, effects) {
    const node = world.nearestNode(this.x, this.y, KEEPER.gatherRange);
    if (!node) {
      this.gatherTarget = null;
      this.gatherProgress = 0;
      return null;
    }
    if (this.gatherTarget !== node) {
      this.gatherTarget = node;
      this.gatherProgress = 0;
    }
    this.facing = Math.atan2(node.y - this.y, node.x - this.x);
    this.gatherProgress += dt / KEEPER.gatherSeconds;
    if (this.gatherProgress < 1) return null;
    this.gatherProgress = 0;
    sounds.chop();
    const resource = world.strikeNode(node);
    if (!resource) {
      effects.spark(node.x, node.y - 14, '#d8cfb4');
      return null;
    }
    this.inventory[resource] = (this.inventory[resource] ?? 0) + 1;
    sounds.pickup();
    effects.floater(node.x, node.y - 26, `+1 ${YIELD_NAMES[resource] ?? resource}`, '#ffe9a8');
    effects.spark(node.x, node.y - 10, '#ffe9a8');
    return { resource, amount: 1 };
  }

  /** Begin an axe swing if the cooldown and stamina allow. Returns true then. */
  trySwing(sounds) {
    if (this.attackTimer > 0 || this.stamina < KEEPER.attackStamina) return false;
    this.attackTimer = KEEPER.attackCooldown;
    this.swingTimer = 0.16;
    this.stamina -= KEEPER.attackStamina;
    sounds.swing();
    return true;
  }

  hurt(amount, sounds) {
    if (this.hurtTimer > 0) return;
    this.health = clamp(this.health - amount, 0, KEEPER.maxHealth);
    this.hurtTimer = 0.55;
    sounds.hurt();
  }

  eat(resource) {
    const table = {
      berry: { hunger: 16, health: 0, message: 'Emberberries: tart and warming.' },
      mushroom: { hunger: 9, health: -4, message: 'Raw chanterelle — bitter, and it bites back a little.' },
      meat: { hunger: 12, health: 0, message: 'Raw meat. Roasting it by the fire would serve better.' },
    };
    const meal = table[resource];
    if (!meal || (this.inventory[resource] ?? 0) <= 0) {
      return { ok: false, message: `No ${resource} in the pack.` };
    }
    this.inventory[resource] -= 1;
    this.hunger = clamp(this.hunger + meal.hunger, 0, KEEPER.maxHunger);
    this.health = clamp(this.health + meal.health, 0, KEEPER.maxHealth);
    return { ok: true, message: meal.message };
  }

  /**
   * Advance the needs. Returns 'starving', 'freezing', or null — the game
   * turns those into warnings. Warmth is the night's real currency: it drains
   * after dark and in rain, and only fire gives it back.
   */
  tickNeeds(dt, isNight, nearFire, raining) {
    this.attackTimer = Math.max(0, this.attackTimer - dt);
    this.swingTimer = Math.max(0, this.swingTimer - dt);
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.hunger = clamp(this.hunger - (isNight ? KEEPER.hungerDrainNight : KEEPER.hungerDrainDay) * dt, 0, KEEPER.maxHunger);
    if (nearFire) {
      this.warmth = clamp(this.warmth + KEEPER.warmthGainNearFire * dt, 0, KEEPER.maxWarmth);
    } else if (isNight || raining) {
      let drain = 0;
      if (isNight) drain += KEEPER.warmthDrainNight;
      if (raining) drain += KEEPER.warmthDrainRain;
      if (this.torch) drain *= 0.45; // a carried flame takes the edge off
      this.warmth = clamp(this.warmth - drain * dt, 0, KEEPER.maxWarmth);
    }
    if (this.hunger <= 0) {
      this.health = clamp(this.health - KEEPER.healthDrainStarving * dt, 0, KEEPER.maxHealth);
      return 'starving';
    }
    if (this.warmth <= 0) {
      this.health = clamp(this.health - KEEPER.healthDrainFreezing * dt, 0, KEEPER.maxHealth);
      return 'freezing';
    }
    return null;
  }
}
